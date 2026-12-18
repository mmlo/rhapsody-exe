import type { NoteEvent, Score } from '../types'
import type { Strike } from './types'

export const parts = ['vocals', 'piano', 'guitar', 'bass', 'drums', 'other']
export const colors = ['#fff4e2', '#f0ba6b', '#ff654b', '#b088ff', '#43daff', '#68ecaf']
export const modes = [
  'master',
  'stems',
  'synth',
  'machine',
  'hybrid',
  'fourier',
  'retro',
  'box',
  'bit',
  'network',
] as const
export type Reality = (typeof modes)[number]
export const isPlanned = (id: number) => [2, 3, 6, 7, 9].includes(id)
export function setup() {
  return {
    disabled: [] as number[],
    solo: -1,
    blocked: '',
    isolate: '',
    detune: 0,
    tooth: 0,
    muteTooth: -1,
    pins: [] as NoteEvent[],
    loss: 0,
    jitter: 0,
    latency: 25,
    buffer: 85,
    fault: 0,
    backup: false,
    ttl: 9,
  }
}
export type Edits = ReturnType<typeof setup>
export interface Packet extends Strike {
  seq: number
  hops: number
  ttl: number
  queue: number
  late: boolean
  path: number
  reordered: boolean
}
function hash(n: number) {
  const x = Math.imul((n + 13) ^ 0x7ed55d16, 0x45d9f3b)
  return (Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0) / 4294967296
}
// Packets travel on a virtual timeline. Each equal-cost lane has its own service queue.
// Only the contact or playout time is sent to the worklet. No display-frame callbacks fire notes.
export function arrange(score: Score, id: number, edits: Edits = setup()) {
  const notes = score.notes ?? [],
    rows: Packet[] = [],
    queues = Array(12).fill(-Infinity)
  const family = Array(6).fill(0),
    box = id === 7,
    net = id === 9
  const list = (box ? [...notes, ...edits.pins] : notes).map((n, i) => ({ n, i }))
  if (box) list.sort((a, b) => a.n.time - b.n.time)
  for (const { n, i } of list) {
    if (box && n.instrument === 'drums') continue
    const route = Math.max(0, parts.indexOf(n.instrument)),
      seq = ++family[route]
    const broken = net && edits.fault === 1 + Math.floor(route / 2)
    const alternate = broken && edits.backup
    const path = (route * 2 + ((i + route) % 2) + (alternate ? 5 : 0)) % 12
    const hops = 3 + (path % 3) + (alternate ? 2 : 0)
    const queue = net ? Math.max(0, queues[path] - n.time) : 0
    queues[path] = n.time + queue + 0.004
    const delay = net
      ? Math.max(
          0.002,
          (edits.latency + path * 0.65 + (alternate ? 24 : 0) + (hash(i + 31) * 2 - 1) * edits.jitter) /
            1000 +
            queue,
        )
      : 0
    const late = net && delay > edits.buffer / 1000 + 0.16
    const lost = net && ((broken && !alternate) || edits.ttl < hops || hash(i) * 100 < edits.loss || late)
    const lane = n.midi % (box ? 24 : 17)
    const disabled =
      lost ||
      edits.disabled.includes(i) ||
      edits.blocked === 'all' ||
      edits.blocked === n.instrument ||
      (!!edits.isolate && edits.isolate !== n.instrument) ||
      (edits.solo >= 0 && edits.solo !== i) ||
      (box && lane === edits.muteTooth)
    const midi =
      n.midi +
      ((box ? lane === edits.tooth : n.instrument === 'guitar' || n.instrument === 'piano')
        ? edits.detune
        : 0)
    const flight = box ? 2 : net ? 0.55 : id === 3 ? 0.67 : 0
    const launch = n.time - flight
    // The machine follows a calibrated finite flight. The contact at u=1 is
    // the same root used for the hammer, pick, beater and bell gates.
    const contact = launch + flight
    const time = net ? contact + Math.max(0, delay - edits.buffer / 1000) : contact
    rows.push({
      ...n,
      id: i,
      sourceTime: n.time,
      midi,
      lane,
      launch,
      time,
      route,
      alternate,
      disabled,
      lost,
      delay,
      seq,
      queue,
      path,
      hops,
      ttl: edits.ttl - hops,
      late,
      reordered: false,
    })
  }
  if (net) {
    rows.sort((a, b) => a.time - b.time || a.id - b.id)
    const last = Array(6).fill(0)
    for (const n of rows)
      if (!n.lost) {
        n.reordered = last[n.route] > n.seq
        last[n.route] = Math.max(last[n.route], n.seq)
      }
  }
  const heard = rows.filter((v) => !v.disabled)
  return {
    rows,
    heard,
    dropped: rows.length - heard.length,
    reordered: heard.filter((n) => n.reordered).length,
  }
}
export function near<T extends NoteEvent>(events: T[], t: number, start = -0.3, end = 2) {
  let lo = 0,
    hi = events.length
  while (lo < hi) {
    const m = (lo + hi) >>> 1
    if (events[m].time < t + start) lo = m + 1
    else hi = m
  }
  let j = lo
  while (j < events.length && events[j].time < t + end) j++
  return events.slice(lo, j)
}
// Choose a passage rich in distinct, active voices. Limit the search to one pass at load.
export function excerpt(s: Score) {
  if (s.duration <= 34) return 0
  let peak = -1,
    best = 0
  for (let t = 1; t < s.duration - 31; t += 0.5) {
    const sums = Array(6).fill(0)
    for (const n of near(s.notes ?? [], t, 5, 12))
      sums[Math.max(0, parts.indexOf(n.instrument))] += n.velocity * n.duration
    const voices = near(s.notes ?? [], t, 8, 11).some((n) => n.instrument === 'vocals')
    const attacks = near(s.notes ?? [], t, 20, 30).length
    const value =
      sums.reduce((r, x) => r + Math.min(1, x / 80), 0) +
      Number(voices) * 2 +
      Math.min(1, attacks / 120) +
      (s.rms[Math.floor(t * s.fps)] || 0) * 0.4
    if (value > peak) {
      peak = value
      best = t
    }
  }
  return best
}
export function guide(s: Score) {
  const cues =
    s.sections?.length === 11
      ? [
          [0, 0],
          [16.59, 1],
          [50.57, 2],
          [81.1, 3],
          [140.4, 4],
          [158.5, 5],
          [184.98, 6],
          [212, 7],
          [232, 8],
          [249.14, 9],
          [296.79, 0],
        ]
      : [
          [0, 0],
          [0.085, 1],
          [0.17, 2],
          [0.27, 3],
          [0.4, 4],
          [0.48, 5],
          [0.58, 6],
          [0.66, 7],
          [0.735, 8],
          [0.8, 9],
          [0.91, 0],
        ].map(([t, id]) => [
          s.onsets.find((v) => t > 0 && v >= t * s.duration && v < t * s.duration + 0.5) ?? t * s.duration,
          id,
        ])
  return cues
}
