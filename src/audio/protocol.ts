import type { Score } from '../types'

export interface Radio {
  tune: number
  unit: number
  noise: number
  offset: number
  interference?: number
  text?: string
}
export type Transmission = 'morse' | 'pulse' | 'hybrid'
export const carriers = ['A', 'B', 'C']

// International Morse, uppercase letters and digits.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const codes = (
  '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ' +
  '----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.'
).split(' ')

export function morse(text: string) {
  return text
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .map((word) =>
      [...word]
        .map((letter) => {
          const code = codes[alphabet.indexOf(letter)]
          if (!code) throw new Error('Morse supports A-Z, 0-9 and spaces')
          return code
        })
        .join(' '),
    )
    .join(' / ')
}

export const beacon = 'CQ 1975 SIGNAL FOUND'
export function decodeMorse(text: string) {
  return text
    .trim()
    .split(/\s*\/\s*/)
    .map((word) =>
      word
        .split(/\s+/)
        .map((glyph) => {
          const i = codes.indexOf(glyph)
          if (i < 0 || !glyph) throw new Error('Invalid Morse glyph')
          return alphabet[i]
        })
        .join(''),
    )
    .join(' ')
}

export function keyMessage(text: string) {
  const phrase = morse(text)
  if (!phrase) throw new Error('Empty message')
  const keyed: number[] = [],
    letters: string[] = [],
    glyphs: string[] = []
  const tokens = phrase.split(' ')
  for (let i = 0; i < tokens.length; i++) {
    const glyph = tokens[i]
    if (glyph === '/') continue
    const gap = tokens[i + 1] === '/' || i === tokens.length - 1 ? 7 : 3
    const bits = [...glyph].map((g) => (g === '.' ? '1' : '111')).join('0') + '0'.repeat(gap)
    for (const b of bits) {
      keyed.push(Number(b))
      letters.push(decodeMorse(glyph))
      glyphs.push(glyph)
    }
  }
  return { keyed, letters, glyphs }
}

// Strict unit decoder. Missing marks or malformed spacing are detected rather than guessed.
export function decodeUnits(bits: number[]) {
  if (bits.some((b) => b !== 0 && b !== 1)) throw new Error('Invalid bit')
  const code = bits
    .join('')
    .replace(/0+$/, '')
    .replace(/1+|0+/g, (run) => {
      switch (run) {
        case '1':
          return '.'
        case '111':
          return '-'
        case '0':
          return ''
        case '000':
          return ' '
        case '0000000':
          return ' / '
        default:
          throw new Error('Invalid run')
      }
    })
  return decodeMorse(code)
}

export interface Pulse {
  ms: number
  channel: number
  hz10: number
  level: number
  units: number
}

/** Eight-byte, network-order events. Timestamps are absolute to permit direct access. */
export function encode(events: Pulse[]): Uint8Array {
  const bytes = new Uint8Array(events.length * 8)
  const data = new DataView(bytes.buffer)
  let last = 0
  events.forEach(({ ms, channel, hz10, level, units }, i) => {
    if (
      ![ms, channel, hz10, level, units].every(Number.isInteger) ||
      ms < last ||
      ms > 0xffffffff ||
      channel < 0 ||
      channel > 2 ||
      hz10 <= 0 ||
      hz10 > 65535 ||
      level < 0 ||
      level > 255 ||
      units < 1 ||
      units > 63
    )
      throw new Error('Invalid pulse')
    last = ms
    data.setUint32(i * 8, ms)
    data.setUint16(i * 8 + 4, hz10)
    data.setUint8(i * 8 + 6, level)
    data.setUint8(i * 8 + 7, (channel << 6) | units)
  })
  return bytes
}

export function decode(bytes: Uint8Array) {
  if (bytes.length % 8) throw new Error('Incomplete pulse')
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const events: Pulse[] = []
  for (let i = 0; i < bytes.length; i += 8) {
    const tag = data.getUint8(i + 7)
    const event = {
      ms: data.getUint32(i),
      hz10: data.getUint16(i + 4),
      level: data.getUint8(i + 6),
      channel: tag >> 6,
      units: tag & 63,
    }
    if (!event.hz10 || !event.units || event.channel === 3 || (i && event.ms < events[events.length - 1].ms))
      throw new Error('Corrupt pulse')
    events.push(event)
  }
  return events
}

export function packetize(score: Score) {
  const events: Pulse[] = []
  if (score.notes?.length) {
    const free = [0, 0, 0]
    for (const n of score.notes) {
      if (n.time < 0 || n.time >= score.duration || n.velocity <= 0 || n.duration <= 0) continue
      let channel = n.instrument === 'bass' ? 1 : n.instrument === 'vocals' ? 0 : 2
      if (free[channel] > n.time) channel = free.indexOf(Math.min(...free))
      if (free[channel] > n.time) continue
      const units = Math.min(63, Math.max(1, Math.round(n.duration / 0.08)))
      const hz = 440 * 2 ** ((n.midi - 69 + (n.bend?.[0] ?? 0)) / 12)
      if (hz < 1 || hz > 6553.5) continue
      const frame = Math.min(score.rms.length - 1, Math.round(n.time * score.fps))
      const strength = score.activation?.[n.instrument]?.[frame] ?? 1
      events.push({
        ms: Math.round(n.time * 1000),
        channel,
        hz10: Math.round(hz * 10),
        units,
        level: Math.min(255, Math.round(((255 * n.velocity) / 127) * (0.65 + 0.35 * strength))),
      })
      free[channel] = n.time + Math.min(0.09, n.duration)
    }
    return encode(events)
  }
  // Merge rhythmic landmarks. Sustain packets carry sustained notes between landmarks.
  const starts = [...score.onsets, ...score.beats].sort((a, b) => a - b)
  let last = -1
  function append(t: number) {
    if (t < 0 || t >= score.duration || t - last < 0.09) return
    last = t
    const i = Math.min(score.rms.length - 1, Math.round(t * score.fps))
    const chroma = score.chroma[i]
    if (score.rms[i] < 0.008) return
    const root = chroma.indexOf(Math.max(...chroma))
    const bass = 261.6256 * Math.pow(2, root / 12)
    const activation = score.activation
    const vocals = activation?.vocals?.[i] ?? 0
    const sung = vocals > 0.2 ? score.vocalPitch?.[i] : 0
    let lead = sung || score.pitch[i] || bass * 1.5
    if (!Number.isFinite(lead) || lead <= 0) lead = bass * 1.5
    while (lead > 880) lead /= 2
    while (lead > 0 && lead < 440) lead *= 2
    const emit = (channel: number, hz: number, strength: number, units: number) => {
      const level = Math.min(255, Math.round(255 * Math.sqrt(Math.max(0, strength))))
      if (level) events.push({ ms: Math.round(t * 1000), channel, hz10: Math.round(hz * 10), level, units })
    }
    const upper = 0.6 * score.rms[i] + 0.4 * score.mid[i]
    const low = 0.7 * score.bass[i] + 0.3 * score.rms[i]
    const attack = 0.6 * score.high[i] + 0.4 * score.flux[i]
    emit(0, lead, 0.6 * upper + 0.4 * (activation?.vocals?.[i] ?? upper), 2)
    emit(1, bass, 0.5 * low + 0.5 * (activation?.bass?.[i] ?? low), 3)
    emit(2, lead * 1.5, 0.5 * attack + 0.5 * (activation?.drums?.[i] ?? attack), 1)
  }
  for (const t of starts.concat(score.duration)) {
    const prev = Math.max(last, 0)
    for (let s = prev + 0.32; s < t - 0.1; s += 0.32) append(s)
    append(t)
  }
  return encode(events)
}

export function at(events: Pulse[], ms: number) {
  let lo = 0,
    hi = events.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (events[mid].ms <= ms) lo = mid + 1
    else hi = mid
  }
  return lo - 1
}

export function message(mode: Transmission, t: number, radio: Radio, events: Pulse[]) {
  const { keyed, letters, glyphs } = keyMessage(radio.text ?? beacon)
  const i = Math.floor(t / radio.unit) % keyed.length
  const code = letters[i] + ' ' + glyphs[i]
  if (mode === 'morse') return code
  const last = at(events, t * 1000)
  const current =
    last < 0
      ? '…'
      : events
          .slice(Math.max(0, last - 2), last + 1)
          .filter((e) => e.ms === events[last].ms && (mode !== 'hybrid' || e.channel !== 0))
          .map((e) => carriers[e.channel] + ' ' + (e.hz10 / 10).toFixed(1) + ' Hz')
          .join(' · ')
  return mode === 'pulse' ? current : letters[i] + ' ' + glyphs[i] + ' / ' + current
}

const TAU = 2 * Math.PI
const beaconHz = [600, 450, 900]

/** A deterministic keyed radio. Source time, not display frames, determines every oscillator. */
export class Receiver {
  private channels: Pulse[][]
  private text = beacon
  private keyed = keyMessage(beacon).keyed
  private indices = [-1, -1, -1]
  constructor(events: Pulse[]) {
    this.channels = [0, 1, 2].map((c) => events.filter((e) => e.channel === c))
  }

  sample(channel: number, mode: Transmission, t: number, radio: Radio) {
    let envelope = 0,
      frequency = beaconHz[channel],
      level = 0.38
    if (mode === 'morse' || (mode === 'hybrid' && channel === 0)) {
      const text = radio.text ?? beacon
      if (text !== this.text) {
        this.keyed = keyMessage(text).keyed
        this.text = text
      }
      const keyed = this.keyed
      const unit = t / radio.unit,
        index = Math.floor(unit) % keyed.length
      const fraction = unit - Math.floor(unit)
      if (keyed[index]) {
        const attack = index > 0 && keyed[index - 1] ? 1 : fraction * radio.unit * 200
        const release = keyed[index + 1] ? 1 : (1 - fraction) * radio.unit * 200
        envelope = Math.min(1, attack, release)
      }
    } else {
      const events = this.channels[channel],
        ms = t * 1000
      let i = this.indices[channel]
      if ((i >= 0 && ms < events[i].ms) || (i + 1 < events.length && ms >= events[i + 1].ms))
        this.indices[channel] = i = at(events, ms)
      if (i >= 0) {
        const event = events[i]
        const age = t - 0.001 * event.ms
        const end = i + 1 < events.length ? 0.001 * (events[i + 1].ms - event.ms) : Infinity
        const left = Math.min(event.units * radio.unit, end) - age
        envelope = Math.min(1, age * 180, Math.max(0, left * 100))
        frequency = event.hz10 / 10
        level = event.level / 255
      }
    }
    frequency += radio.offset
    const delta = (frequency - radio.tune) / 325
    const signal = (envelope * level * Math.sin(TAU * frequency * t)) / (1 + delta * delta)
    if (!radio.noise && !radio.interference) return 0.19 * signal
    // Repeatable white static plus a drifting adjacent carrier.
    const s = Math.imul(Math.floor(t * 44100) ^ (channel * 0x132bf), 0x45d9f3b)
    const noise = Math.imul(s ^ (s >>> 16), 0x45d9f3b) / 0x80000000
    const adjacent = Math.sin(TAU * (radio.tune + 38 + channel * 9) * t + 5 * Math.sin(t * 4))
    return (
      0.19 * signal + radio.noise * 0.047 * noise + (radio.interference ?? radio.noise) * 0.045 * adjacent
    )
  }
}

// Coherent detection of the A lane before the monitor mixer. Only framing, unit duration
// and oscillator frequency are shared with the transmitter, never the transmitted bits.
export function receiveFrame(radio: Radio) {
  const reference = keyMessage(radio.text ?? beacon).keyed,
    receiver = new Receiver([])
  const bits: number[] = []
  let errors = 0,
    peak = 0
  for (let i = 0; i < reference.length; i++) {
    let sum = 0
    for (let j = 0; j < 64; j++) {
      const t = (i + 0.16 + (0.68 * (j + 0.5)) / 64) * radio.unit
      sum += receiver.sample(0, 'hybrid', t, radio) * Math.sin(tauHz(radio) * t)
    }
    const strength = (2 * sum) / 64
    peak = Math.max(peak, strength)
    const bit = Number(strength > 0.031)
    bits.push(bit)
    if (bit !== reference[i]) errors++
  }
  let text = ''
  try {
    text = decodeUnits(bits)
  } catch {
    /* Unreadable frame. */
  }
  return { bits, text, errors, peak }
}
function tauHz(radio: Radio) {
  return TAU * (600 + radio.offset)
}
