import { pack, stride, unpack, type PackedScore } from './plan.ts'
import type { NoteEvent } from '../types'
import { realityDefaults, type PerformanceMode, type RealityOptions } from './realities.ts'

const tau = 2 * Math.PI
const sin = Math.sin
const exp = Math.exp
const priority: Record<string, number> = { vocals: 35, bass: 26, piano: 18, guitar: 18, drums: 14, other: 4 }

// Integrated linearly interpolated Hz makes bends reproducible on random seeks.
function prepare(note: NoteEvent) {
  const curve = note.bend?.length ? note.bend : [0]
  const hz = curve.map((b) => 440 * 2 ** ((note.midi - 69 + b) / 12))
  const step = note.duration / Math.max(1, hz.length - 1)
  const cycles = [0]
  for (let i = 1; i < hz.length; i++) cycles.push(cycles[i - 1] + step * (hz[i - 1] + hz[i]) * 0.5)
  // Closed-form truncation of the Karplus–Strong delay loop. For a period
  // of P samples, its two-point averaging filter attenuates harmonic k by
  // cos(pi*k/P) on each traversal. Fractional traversals permit direct seeking.
  const loss = (k: number) =>
    hz[0] * Math.log(Math.max(0.0001, 0.998 * Math.cos((Math.PI * k * hz[0]) / 44100)))
  const formant = (f: number) => Math.max(1, Math.round(f / hz[0]))
  return {
    ...note,
    hz,
    cycles,
    step,
    end: note.time + note.duration,
    loss1: loss(1),
    loss2: loss(2),
    loss3: loss(3),
    f1: formant(730),
    f2: formant(1100),
    weight: note.velocity + (priority[note.instrument] ?? 0),
  }
}
type Voice = ReturnType<typeof prepare>
function randomAt(t: number) {
  const z = Math.imul(Math.floor(t * 44100), 0x45d9f3b)
  return Math.imul(z ^ (z >>> 16), 0x45d9f3b) / 0x80000000
}
function phase(v: Voice, age: number) {
  const i = Math.min(v.hz.length - 1, Math.floor(age / v.step))
  const dt = age - i * v.step
  return tau * (v.cycles[i] + dt * (v.hz[i] + (0.5 * ((v.hz[i + 1] ?? v.hz[i]) - v.hz[i]) * dt) / v.step))
}
function string(v: Voice, p: number, t: number) {
  return (
    sin(p) * exp(t * v.loss1) + 0.46 * sin(p * 2) * exp(t * v.loss2) + 0.26 * sin(p * 3) * exp(t * v.loss3)
  )
}
function drum(p: number, t: number) {
  const attack = randomAt(t) * exp(-t * 64)
  return (
    (sin(p + 4 * (1 - exp(-60 * t))) + 0.37 * sin(1.59 * p) + 0.27 * sin(2.14 * p)) * exp(-t * 20) +
    0.58 * attack
  )
}
function orchestra(v: Voice, p: number, t: number) {
  switch (v.instrument) {
    case 'bass':
      return Math.tanh(1.3 * string(v, p, t) + 0.32 * sin(p * 2) * exp(-7 * t))
    case 'guitar':
      return Math.tanh(1.6 * string(v, p, t)) + 0.09 * randomAt(t) * exp(-60 * t)
    case 'vocals': {
      const vowel = p + 0.13 * sin(34 * t)
      return 0.82 * sin(vowel) + 0.32 * sin(vowel * v.f1) + 0.18 * sin(vowel * v.f2) + 0.023 * randomAt(t)
    }
    case 'drums':
      return drum(p, t)
    case 'piano':
      return (
        (sin(p) + 0.25 * sin(2.002 * p) * exp(-t * 4) + 0.17 * sin(3.009 * p) * exp(-t * 7)) * exp(-t * 1.8)
      )
    default:
      return sin(p + 0.82 * exp(-t * 6) * sin(2.02 * p)) * exp(-t * 1.12)
  }
}
function mechanical(v: Voice, p: number, t: number) {
  const strike = randomAt(t) * 0.16 * exp(-t * 76)
  switch (v.instrument) {
    case 'bass':
      return string(v, p, t) * exp(-0.7 * t) + strike
    case 'guitar':
      return 0.78 * string(v, p, t) + 0.27 * sin(4.01 * p) * exp(-26 * t) + strike
    case 'drums':
      return drum(p, t) + strike
    case 'piano':
      return (
        sin(p) * exp(-t * 2.1) +
        0.39 * sin(p * 2.002) * exp(-t * 3.8) +
        0.22 * sin(3.008 * p) * exp(-t * 9.3) +
        strike
      )
    default:
      return (
        sin(p) * exp(-t * 2.7) +
        0.38 * sin(2.756 * p) * exp(-t * 8) +
        0.16 * sin(p * 5.404) * exp(-t * 10) +
        strike
      )
  }
}
function tooth(v: Voice, p: number, t: number) {
  const k = 1.5 + 0.0014 * v.hz[0]
  const wood = sin(197 * t * tau) * exp(-24 * t)
  return (
    sin(p) * exp(-k * t) +
    0.3 * sin(p * 2.006) * exp(-k * 2.7 * t) +
    0.17 * sin(p * 5.91) * exp(-k * 5.1 * t) +
    0.17 * wood +
    0.07 * randomAt(t) * exp(-110 * t)
  )
}
const profileCap = { psg: 3, chip: 4, fm: 6, expanded: 16 }
function chipHz(v: Voice, o: RealityOptions) {
  const divisor = o.profile === 'psg' ? 32 : 16
  const hz = (o.profile === 'psg' ? 1789773 : 1000000) / divisor
  return (o.clock * hz) / Math.max(1, Math.round(hz / v.hz[0]))
}
function chip(v: Voice, p: number, t: number, o: RealityOptions) {
  const cycles = (p * chipHz(v, o)) / (tau * v.hz[0])
  const u = cycles - Math.floor(cycles)
  const wave = o.profile === 'fm' ? 'fm' : o.wave
  let y = 0
  if (v.instrument === 'drums' && o.noise) y = randomAt(t) * exp(-t * 18)
  else
    switch (wave) {
      case 'fm':
        y = sin(tau * u + 2.4 * sin(2 * tau * u) * exp(-6 * t))
        break
      case 'triangle':
        y = 4 * Math.abs(u - 0.5) - 1
        break
      case 'saw':
        y = 2 * u - 1
        break
      case 'pulse':
        y = (u < o.duty ? 1 : 0) - o.duty
        break
      default:
        y = u < 0.5 ? 1 : -1
    }
  const steps = (1 << (o.depth - 1)) - 1
  return Math.round(steps * y * exp(-t * o.decay)) / steps
}

export class NoteSynth {
  private score: PackedScore
  private cache: (Voice | undefined)[] = Array(128)
  private cacheIndex = new Int32Array(128).fill(-1)
  private picked: Voice[] = []
  private nextBoundary = -Infinity
  private last = -Infinity
  private instrument = ''
  private register = -1
  private mode: PerformanceMode = 'synth'
  private options: RealityOptions = realityDefaults
  constructor(notes: NoteEvent[] | PackedScore) {
    this.score = Array.isArray(notes) ? pack(notes) : notes
  }
  private voice(i: number) {
    const key = i & 127
    if (this.cacheIndex[key] !== i) {
      this.cacheIndex[key] = i
      this.cache[key] = prepare(unpack(this.score, i))
    }
    return this.cache[key]!
  }
  private select(t: number, instrument: string, register: number, mode: PerformanceMode, o: RealityOptions) {
    this.mode = mode
    this.instrument = instrument
    this.register = register
    this.options = o
    const fields = this.score.fields,
      count = fields.length / stride
    let lo = 0,
      hi = count
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (fields[mid * stride + 8] <= t) lo = mid + 1
      else hi = mid
    }
    const chosen = this.picked
    chosen.length = 0
    this.nextBoundary = Infinity
    const cap = mode === 'retro' ? Math.min(profileCap[o.profile], o.voices) : 48
    for (let i = lo; i < count; i++) {
      const start = fields[i * stride]
      if (start > t) {
        this.nextBoundary = Math.min(this.nextBoundary, start)
        break
      }
      if (start + fields[i * stride + 1] <= t) continue
      const v = this.voice(i)
      if (
        (instrument !== 'all' && v.instrument !== instrument) ||
        (register >= 0 && (v.instrument !== 'vocals' || v.register !== register))
      )
        continue
      if (mode === 'retro' && v.instrument === 'drums' && !o.noise) continue
      this.nextBoundary = Math.min(this.nextBoundary, v.end)
      // An attack gets a brief priority boost over a sustained note. Evaluate
      // only when the set of playable notes changes, never from render frames.
      let k = chosen.length
      while (k > 0 && chosen[k - 1].weight + chosen[k - 1].time * 18 < v.weight + v.time * 18) k--
      if (k < cap) {
        if (chosen.length === cap) chosen.pop()
        for (let j = chosen.length; j > k; j--) chosen[j] = chosen[j - 1]
        chosen[k] = v
      }
    }
  }
  sample(
    t: number,
    instrument = 'all',
    register = -1,
    mode: PerformanceMode = 'synth',
    o: RealityOptions = realityDefaults,
  ) {
    if (
      t < this.last ||
      t >= this.nextBoundary ||
      this.mode !== mode ||
      this.instrument !== instrument ||
      this.register !== register ||
      this.options !== o
    )
      this.select(t, instrument, register, mode, o)
    this.last = t
    let sum = 0
    for (let i = 0; i < this.picked.length; i++) {
      const v = this.picked[i],
        age = t - v.time,
        p = phase(v, age)
      const env =
        Math.max(
          0,
          Math.min(1, age * (mode === 'machine' || mode === 'box' ? 1400 : 230), (v.end - t) * 90),
        ) *
        (v.velocity / 127)
      let y = 0
      switch (mode) {
        case 'retro':
          y = chip(v, p, age, o)
          break
        case 'machine':
          y = mechanical(v, p, age)
          break
        case 'box':
          y = tooth(v, p, age)
          break
        default:
          y = orchestra(v, p, age)
      }
      sum += y * env
    }
    return 0.78 * Math.tanh(sum * (mode === 'retro' ? 0.22 : 0.29))
  }
  report() {
    const n = this.picked.length
    const resonators = this.mode === 'machine' || this.mode === 'box' ? n : 0
    const instructions = this.picked.slice(0, 16).map((v, i) => {
      const retro = this.mode === 'retro',
        o = this.options
      const opcode = retro
        ? v.instrument === 'drums'
          ? 'NOISE'
          : o.profile === 'fm'
            ? 'FM'
            : o.wave.toUpperCase()
        : this.mode === 'box'
          ? 'PIN'
          : this.mode === 'machine'
            ? 'HIT'
            : 'NOTE'
      const hz = retro ? chipHz(v, o) : v.hz[0]
      return '@' + v.time.toFixed(3) + ' #' + i + ' ' + opcode + ' ' + hz.toFixed(1) + ' Hz V' + v.velocity
    })
    return { voices: n, resonators, oscillators: n - resonators, instructions }
  }
}
