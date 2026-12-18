import type { NoteEvent } from '../types'
export const names = ['vocals', 'piano', 'guitar', 'bass', 'drums', 'other'] as const
const tuning = { guitar: [40, 45, 50, 55, 59, 64], bass: [28, 33, 38, 43] }
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n))

// Adapter for the original instrument rigs. Never modify the shared analysis.
type Gesture = {
  t: number
  d: number
  pitch: number
  v: number
  line: number
  curve: number[]
  finger: number
  fret: number
  string: number
  idx: number
}
export function prepare(notes: NoteEvent[]) {
  const tracks = names.map((key) => {
    const part: Gesture[] = []
    const lead = key === 'guitar',
      strings = lead ? tuning.guitar : key === 'bass' ? tuning.bass : null
    let center = lead ? 10 : 4,
      last: Gesture[] = []
    for (const n of notes) {
      if (n.instrument !== key) continue
      const e = {
        t: n.time,
        d: n.duration,
        v: n.velocity,
        curve: n.bend,
        pitch: n.midi,
        line: n.register,
        idx: part.length,
        finger: 0,
        string: 0,
        fret: 0,
      }
      if (strings) {
        const aim = lead ? (e.pitch >= 65 ? 12 : 5) : 4
        last = last.filter((q) => q.t + q.d > e.t + 0.02)
        const options = strings
          .map((p, string) => {
            const fret = e.pitch - p
            const cost =
              Math.abs(fret - aim) * 0.45 +
              Math.abs(fret - center) * 0.88 +
              (last.some((q) => q.string === string) ? 16 : 0)
            return { string, fret, cost }
          })
          .filter((q) => q.fret >= 0 && q.fret <= (lead ? 24 : 22))
          .sort((a, b) => a.cost - b.cost)
        if (!options.length) continue
        e.fret = options[0].fret
        e.string = options[0].string
        if (e.fret > 0) {
          center = clamp(center, e.fret - 2, e.fret + 1)
          const target = clamp(Math.round(e.fret - center) + 2, 1, 4)
          e.finger =
            [1, 2, 3, 4]
              .filter((j) => !last.some((q) => q.finger === j))
              .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0] ?? target
        }
        last.push(e)
      }
      part.push(e)
    }
    return { key, part }
  })
  // Cut at entrances and regular phrase intervals. Derive the edit from the
  // supplied events so a new score has its own shots and seeking is repeatable.
  const entrances = tracks
    .flatMap((m, i) => (m.part.length && i !== 5 ? [m.part[0].t] : []))
    .sort((a, b) => a - b)
  const shots: { t: number; id: number; preset: number }[] = []
  const end = notes.at(-1)?.time ?? 0
  const visits = names.map(() => 0)
  for (let t = 0; t <= end;) {
    const entrance = entrances.find((x) => x >= t + 3 && x < t + 11)
    const next = entrance ?? t + 8
    const weights = tracks.map(({ part }, i) => {
      let weight = 0
      for (let k = upper(part, t - 0.001); k < part.length && part[k].t < next; k++) {
        const e = part[k]
        weight += (e.v / 127) * Math.sqrt(e.d + 0.08)
        if (!k && i !== 5 && e.t <= t + 0.1) weight += 100
      }
      return weight * [1, 0.85, 1.3, 1.8, 1.55, 0.46][i] * (i === shots.at(-1)?.id ? 0.18 : 1)
    })
    const id = weights.indexOf(Math.max(...weights))
    shots.push({ t, id, preset: [0, 0, 1, 0, 2, 0, 3][visits[id]++ % 7] })
    t = next
  }
  return { tracks, shots }
}

export function upper(list: (number | { t: number })[], t: number) {
  let a = 0,
    b = list.length
  while (a < b) {
    const mid = (a + b) >> 1,
      item = list[mid]
    if ((typeof item === 'number' ? item : item.t) <= t) a = mid + 1
    else b = mid
  }
  return a
}
export function sounding(m: { part: Gesture[] }, t: number) {
  const a = m.part,
    list = []
  for (let i = upper(a, t) - 1; i >= 0 && a[i].t >= t - 12; i--) if (a[i].t + a[i].d > t) list.push(a[i])
  return list
}
export function activePart(m: { part: Gesture[]; key?: string }, t: number) {
  const a = m.part,
    k = upper(a, t)
  const active = sounding(m, t)
  let ev = a[Math.max(0, k - 1)]
  if (active.length && (m.key === 'guitar' || m.key === 'bass'))
    ev = active.sort((x, y) => (y.pitch - x.pitch) * (m.key === 'guitar' ? 2 : 0.08) + y.v - x.v)[0]
  else if (!active.length && a[k] && a[k].t - t < 0.12) ev = a[k]
  if (!ev)
    return {
      ev: { pitch: 40, string: 0, fret: 0, finger: 0, v: 0, d: 0, curve: [] },
      idx: 0,
      active: false,
      age: 60,
    }
  return { ev, idx: ev.idx, active: !!active.length, age: t - ev.t }
}
export function bendAt(e: Gesture, t: number) {
  if (!e.curve?.length) return 0
  const f = clamp(t * 20, 0, e.curve.length - 1),
    i = Math.floor(f)
  return e.curve[i] + (e.curve[Math.min(i + 1, e.curve.length - 1)] - e.curve[i]) * (f - i)
}
