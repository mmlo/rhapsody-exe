import type { Frame, NoteEvent, Score } from '../types'

export const keys = 17
export const pitchX = (k: number) => (k - 8) * 0.5
export const radius = 0.161,
  floor = 0.52,
  gravity = 13
export const contact = floor + 0.0185 + radius
export const keyFor = (midi: number) => (((Math.round(midi) - 48) % keys) + keys) % keys
export function upper(list: number[], t: number) {
  let a = 0,
    b = list.length
  while (a < b) {
    const m = (a + b) >>> 1
    if (list[m] <= t) a = m + 1
    else b = m
  }
  return a
}

interface Hit {
  t: number
  id: number
  noteId: number
  k: number
  strength: number
  launch: number
}
export function choreography(score: Score) {
  const notes = score.notes ?? []
  const voices: Hit[][] = Array.from({ length: keys }, () => [])
  const start = score.starts[2],
    end = score.starts[3]
  let hero: Hit | undefined,
    priority = -Infinity
  for (const [noteId, note] of notes.entries()) {
    const t = note.time,
      strength = note.velocity / 127
    const hit = { t, id: -1, noteId, k: keyFor(note.midi), strength, launch: t - 0.135 }
    voices[hit.k].push(hit)
    if (t >= start + 4 && t < Math.min(start + 7, end)) {
      const rank = (note.instrument === 'piano' ? 2 : 0) + strength
      if (rank > priority) {
        priority = rank
        hero = hit
      }
    }
  }
  const attacks: Hit[] = score.onsets.map((t, id) => {
    const i = Math.min(score.pitch.length - 1, Math.round(t * score.fps))
    const midi = 69 + 12 * Math.log2(score.pitch[i] / 440),
      chord = score.chroma[i] || [0]
    const k = Number.isFinite(midi) ? keyFor(midi) : chord.indexOf(Math.max(...chord)) + 2
    return { t, id, k, noteId: -1, strength: 1, launch: t - 0.135 }
  })
  hero ??= attacks.find((hit) => hit.t >= start + 4 && hit.t < Math.min(start + 8, end))
  const lead: Hit[] = hero ? [hero] : []
  for (const hit of attacks) {
    if (hit.t < start || hit.t >= end) continue
    const bounce = !lead.length || hit.t - lead[lead.length - 1].t > 0.69
    if (bounce) lead.push(hit)
    if (!notes.length || (bounce && hit !== hero)) voices[hit.k].push(hit)
  }
  const keyTimes = voices.map((v) => v.sort((a, b) => a.t - b.t).map((h) => h.t))
  return { hero, lead, leadTimes: lead.map((h) => h.t), voices, keyTimes, scheduled: notes.length }
}

export function arc(start: number, end: number, duration: number, elapsed: number, g = gravity) {
  const age = Math.min(duration, Math.max(0, elapsed))
  const dx = (end - start) / duration
  return {
    x: start + dx * age,
    y: contact + 0.5 * g * age * (duration - age),
    velocity: Math.hypot(dx, g * (duration * 0.5 - age)),
  }
}

type Track = { times: number[]; notes: NoteEvent[] }
const indexes = new WeakMap<Score, Map<string, Track>>()
function tracks(score: Score) {
  let data = indexes.get(score)
  if (data) return data
  data = new Map()
  indexes.set(score, data)
  function add(key: string, note: NoteEvent) {
    let group = data!.get(key)
    if (!group) data!.set(key, (group = { notes: [], times: [] }))
    group.notes.push(note)
    group.times.push(note.time)
  }
  for (const note of score.notes ?? []) {
    add('all', note)
    add(note.instrument, note)
    if (note.instrument === 'vocals') add('voice' + note.register, note)
    if (note.instrument === 'drums') {
      if (note.midi === 35 || note.midi === 36) add('kick', note)
      if ([37, 38, 40].includes(note.midi)) add('snare', note)
    }
  }
  return data
}
function at(track: Track | undefined, t: number) {
  if (track) return track.notes[upper(track.times, t) - 1]
}
export function bendAt(note: NoteEvent | undefined, t: number) {
  if (!note || t < note.time || t > note.time + note.duration || !note.bend?.length) return 0
  const p = ((note.bend.length - 1) * (t - note.time)) / Math.max(0.001, note.duration)
  const i = Math.floor(p),
    value = note.bend[i] ?? 0
  return value + ((note.bend[i + 1] ?? value) - value) * (p - i)
}
export function influences(f: Frame) {
  const data = tracks(f.score),
    times = data.get('all')?.times
  const density = times ? Math.min(1, (upper(times, f.t) - upper(times, f.t - 0.65)) / 16) : f.flux
  const activation = (id: string, fallback: number) => f.score.activation?.[id]?.[f.index] ?? fallback
  const attack = (id: string, fallback: number) => {
    const note = at(data.get(id), f.t)
    return data.has(id) ? (note ? (note.velocity / 127) * Math.exp(-5 * (f.t - note.time)) : 0) : fallback
  }
  const kick = at(data.get('kick'), f.t),
    snare = at(data.get('snare'), f.t)
  const last = f.score.onsets[upper(f.score.onsets, f.t) - 1] ?? -100
  return {
    density,
    bend: bendAt(at(data.get('guitar'), f.t), f.t),
    kick: attack('kick', f.pulse * f.bass),
    snare: attack('snare', f.pulse * f.high),
    kickAge: f.t - (kick?.time ?? (data.has('kick') ? -100 : last)),
    snareAge: f.t - (snare?.time ?? (data.has('snare') ? -100 : last)),
    snareId: upper(data.get('snare')?.times ?? f.score.onsets, f.t),
    bass: activation('bass', f.bass),
    vocals: activation('vocals', f.mid),
    guitar: activation('guitar', f.high),
    piano: activation('piano', f.mid),
    drums: activation('drums', f.pulse),
  }
}

export function choirActivity(f: Frame) {
  const data = tracks(f.score),
    selected = f.register ?? -1
  const contour = f.score.vocalPitch?.[f.index] ?? f.pitch
  const levels = new Float32Array(12),
    color = new Float32Array(12)
  const hasNotes = data.has('vocals')
  let count = 0
  for (let r = 0; r < 4; r++) {
    if (selected >= 0 && selected !== r) continue
    const track = data.get('voice' + r)
    if (!track) continue
    for (let i = upper(track.times, f.t) - 1; i >= 0 && track.times[i] >= f.t - 10; i--) {
      const note = track.notes[i],
        age = f.t - note.time
      if (age > note.duration + 0.6) continue
      const p = Math.round(note.midi + bendAt(note, f.t)) % 12
      const amp = (note.velocity / 127) * Math.exp(-8 * Math.max(0, age - note.duration))
      const index = r * 3 + (p % 3)
      levels[index] = Math.max(levels[index], amp)
      color[p] = Math.max(color[p], amp)
      if (age <= note.duration) count++
    }
  }
  if (!hasNotes && contour > 0) {
    const midi = Math.round(69 + 12 * Math.log2(contour / 440))
    const r = Math.max(0, Math.min(3, Math.floor((midi - 40) / 10)))
    if (selected < 0 || r === selected) {
      color[((midi % 12) + 12) % 12] = 1
      levels[r * 3 + (((midi % 3) + 3) % 3)] = 1
      count++
    }
  }
  return { levels, color, count, contour, selected }
}

// The six interleaved particle populations share their ordering with the orbital beacons.
export const populations = ['other', 'bass', 'guitar', 'vocals', 'drums', 'piano']
export function particleSources(score: Score, t: number) {
  const data = tracks(score)
  return populations.map((name) => at(data.get(name), t) ?? at(data.get('all'), t))
}
