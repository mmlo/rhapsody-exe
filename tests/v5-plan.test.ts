import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrange, setup, parts } from '../src/v5/score.ts'
import type { Score } from '../src/types'
const score = {
  notes: Array.from({ length: 120 }, (_, i) => ({
    time: i * 0.005,
    midi: 40 + (i % 40),
    duration: 0.3,
    instrument: parts[i % 6],
    velocity: 90,
    bend: [],
    register: 0,
  })),
} as Score
test('contact time, identity, muting, retuning and restoration', () => {
  const p = arrange(score, 3)
  for (const e of p.rows) assert.ok(Math.abs(e.time - e.sourceTime) < 1e-8)
  const muted = arrange(score, 3, { ...setup(), disabled: [0], blocked: 'piano', detune: 5 })
  assert.equal(muted.heard.length, 99)
  assert.equal(muted.heard.find((v) => v.id === 2)?.midi, 47)
  assert.deepEqual(arrange(score, 3), p)
})
test('network fault, latency, TTL, reordering, redundancy, buffering and loss', () => {
  const fault = { ...setup(), fault: 2 }
  assert.equal(arrange(score, 9, fault).dropped, 40)
  assert.equal(arrange(score, 9, { ...fault, backup: true }).dropped, 0)
  assert.equal(arrange(score, 9, { ...setup(), ttl: 1 }).dropped, 120)
  assert.equal(arrange(score, 9, { ...setup(), loss: 100 }).heard.length, 0)
  assert.ok(arrange(score, 9, { ...setup(), jitter: 100, buffer: 1 }).reordered > 0)
  assert.ok(arrange(score, 9, { ...setup(), latency: 320 }).dropped > 0)
})
test('comb pins, teeth and intervals', () => {
  const p = arrange(score, 7, { ...setup(), pins: [score.notes![0]], muteTooth: 0 })
  assert.ok(p.heard.every((n) => n.lane !== 0 && n.instrument !== 'drums'))
  assert.ok(p.heard.some((n) => n.id === 120))
})
