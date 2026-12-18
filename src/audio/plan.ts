import type { NoteEvent } from '../types'

// Build a bounded number of transferable arrays on the UI thread. In particular,
// do not send the visualization's meshes or packet metadata through structured
// clone, or allocate thousands of voices during one AudioWorklet render quantum.
export const stride = 9
export function pack(notes: NoteEvent[]) {
  const score = notes.filter((n) => n.duration > 0 && n.velocity > 0).sort((a, b) => a.time - b.time)
  const fields = new Float64Array(score.length * stride)
  const bends = new Float64Array(score.reduce((s, n) => s + (n.bend?.length ?? 0), 0))
  const instruments: string[] = []
  let offset = 0,
    end = 0,
    i = 0
  for (const n of score) {
    if (!instruments.includes(n.instrument)) instruments.push(n.instrument)
    fields[i++] = n.time
    fields[i++] = n.duration
    fields[i++] = n.midi
    fields[i++] = n.velocity
    fields[i++] = n.register
    fields[i++] = instruments.indexOf(n.instrument)
    fields[i++] = offset
    if (n.bend) {
      bends.set(n.bend, offset)
      offset += n.bend.length
    }
    fields[i++] = offset
    fields[i++] = end = Math.max(end, n.time + n.duration)
  }
  return { fields, bends, instruments }
}
export type PackedScore = ReturnType<typeof pack>
export function unpack(score: PackedScore, index: number): NoteEvent {
  const { fields, bends, instruments } = score,
    i = index * stride
  return {
    time: fields[i],
    duration: fields[i + 1],
    midi: fields[i + 2],
    velocity: fields[i + 3],
    register: fields[i + 4],
    instrument: instruments[fields[i + 5]],
    bend: Array.from(bends.subarray(fields[i + 6], fields[i + 7])),
  }
}
