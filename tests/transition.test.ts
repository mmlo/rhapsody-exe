import test from 'node:test'
import assert from 'node:assert/strict'
import { crossing } from '../src/scenes/transition.ts'
test('chapter bridges have continuous weights and deterministic endpoints', () => {
  for (const starts of [
    [0, 16.67, 50.65, 185.42, 248.33, 296.89, 349.3],
    [0, 0.35, 0.5, 0.7, 0.94, 1.17, 1.7],
  ]) {
    const end = starts.at(-1)! + 1
    for (let i = 1; i < starts.length; i++) {
      const t = starts[i]
      assert.deepEqual(crossing(t, starts, end), { from: i - 1, to: i, mix: 0.5 })
      assert.equal(crossing((t + starts[i - 1]) * 0.5, starts, end), undefined)
      assert.ok(
        Math.abs(crossing(t - 0.00001, starts, end)!.mix - crossing(t + 0.00001, starts, end)!.mix) < 0.001,
      )
    }
    assert.equal(crossing(end, starts, end), undefined)
  }
})
