import assert from 'node:assert/strict'
import test from 'node:test'
import { query, pitchName, hz, midi, lowerBound } from '../src/engine/timeline.ts'
import type { Score } from '../src/types'
import { presets, readOptions, defaults, link } from '../src/engine/options.ts'
const n = { time: 0.5, duration: 1.25, midi: 69, velocity: 64, instrument: 'piano', register: 0, bend: [] }
test('Timeline includes simultaneous notes at their exact start, excludes releases and locates nearby events', () => {
  const notes = Array.from({ length: 24 }, (_, i) => ({ ...n, midi: i + 40 }))
  notes.push({ ...n, time: 10, instrument: 'bass' })
  const s = { notes, onsets: [0.49, 10] } as Score
  assert.equal(query(s, 0.5).active.length, 24)
  assert.equal(query(s, 1.75).active.length, 0)
  assert.equal(lowerBound(notes, 10), 24)
  assert.equal(query(s, 0.55, 'bass').candidates[0].time, 10)
  assert.equal(query(s, 10).active[0].instrument, 'bass')
  assert.equal(pitchName(69), 'A4')
  assert.equal(hz(69), 440)
})
test('MIDI export has consistent chunk size, timing and end marker', () => {
  const data = midi([n])
  assert.equal(new DataView(data.buffer).getUint32(18), data.length - 22)
  assert.deepEqual([...data.slice(-4)], [0, 255, 47, 0])
  assert.deepEqual([...data.slice(-14, -4)], [131, 116, 145, 69, 64, 137, 98, 129, 69, 0])
})
test('Nine curated presets survive URL serialization', () => {
  assert.equal(presets.length, 9)
  for (const [, , , patch] of presets) {
    const o = { ...defaults, ...patch }
    assert.deepEqual(readOptions(link(o, 12)), o)
  }
})
