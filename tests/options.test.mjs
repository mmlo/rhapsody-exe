import test from 'node:test'
import assert from 'node:assert/strict'
import { chapterAt, link, readOptions, defaults, rng } from '../src/engine/options.ts'
test('share round trip and boundaries', () => {
  const opts = { ...defaults, mass: 1.4, speed: -1, seed: 42 }
  assert.deepEqual(readOptions(link(opts, 44)), opts)
  assert.deepEqual(readOptions('?mass=999&speed=NaN&seed=0&file=/bad&entropy=Infinity'), defaults)
  assert.deepEqual(
    [0, 4, 5, 9, 10, 20].map((t) => chapterAt(t, [0, 5, 10])),
    [0, 0, 1, 1, 2, 2],
  )
})
test('replayable randomness', () => {
  const a = rng(8),
    b = rng(8)
  for (let i = 0; i < 500; i++) assert.equal(a(), b())
})
