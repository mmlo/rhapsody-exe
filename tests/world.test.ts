import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import type { Frame, NoteEvent, Score } from '../src/types.ts'
import { defaults } from '../src/engine/options.ts'
import { choreography, arc, contact, pitchX, choirActivity, influences } from '../src/scenes/worldEvents.ts'
import { musicMachine } from '../src/scenes/musicMachine.ts'
import { choir } from '../src/scenes/choir.ts'
import { createCosmos } from '../src/scenes/cosmos.ts'

function note(time: number, midi: number, instrument: string, register = 0, bend: number[] = []): NoteEvent {
  return { time, midi, instrument, velocity: 127, duration: 0.5, register, bend }
}
function fixture() {
  const notes = [
    note(7, 59, 'piano'),
    note(7, 60, 'bass'),
    note(12, 57, 'vocals', 0),
    note(12, 69, 'vocals', 2),
    note(22, 36, 'drums'),
    note(22, 56, 'guitar', 0, [0, 1, 2]),
    note(22.25, 38, 'drums'),
  ]
  const score = {
    notes,
    starts: [0, 1, 2, 10, 20, 30, 40],
    duration: 42,
    onsets: [6, 7.04, 8.25, 9.25],
    pitch: [440],
    chroma: [Array(12).fill(0.25)],
    fps: 1,
    beats: [0, 1, 2],
    activation: { bass: [0.81], vocals: [0.67] },
  } as Score
  return (t: number): Frame => {
    const chapter = score.starts.findLastIndex((x) => x <= t),
      local = t - score.starts[chapter]
    return {
      t,
      score,
      local,
      progress: local / (score.starts[chapter + 1] - score.starts[chapter]),
      opts: defaults,
      index: 0,
      quality: 1,
      aspect: 1.6,
      motion: 1,
      x: 0,
      y: 0,
      zoom: 1,
      follow: false,
      rms: 0.4,
      pitch: 440,
      chroma: score.chroma[0],
      bass: 0.4,
      mid: 0.5,
      high: 0.2,
      width: 0.4,
      flux: 0.3,
      pulse: 0.8,
    }
  }
}
test('schedule preserves simultaneous hammer strikes and lands on the selected piano note', () => {
  const frame = fixture(),
    { hero, voices } = choreography(frame(3).score)
  assert.equal(hero?.t, 7)
  assert.equal(hero?.noteId, 0)
  assert.equal(voices.flat().filter((hit) => hit.t === 7).length, 2)
  assert.ok(voices.flat().every((hit) => hit.launch < hit.t))
  const machine = musicMachine()
  try {
    machine.update(frame(3))
    assert.ok(machine.metrics.railProgress > 0)
    const launch = machine.metrics.launchTime
    machine.update(frame(launch))
    const x = machine.metrics.heroX
    machine.update(frame(launch + 0.000001))
    assert.ok(Math.abs(machine.metrics.heroX - x) < 0.00003)
    machine.update(frame(7))
    assert.equal(machine.metrics.strikes, 2)
    assert.ok(machine.metrics.distance < 1e-10)
    assert.ok(Math.abs(machine.metrics.heroX - pitchX(hero!.k)) < 1e-10)
    const snapshot = { ...machine.metrics }
    machine.update(frame(8.25 - 0.000001))
    assert.ok(machine.metrics.distance < 0.00003)
    assert.equal(frame(8).score.onsets[machine.metrics.eventId], machine.metrics.impactTime)
    machine.update(frame(7))
    assert.deepEqual(machine.metrics, snapshot)
  } finally {
    machine.dispose()
  }
})
test('analytic arc conserves its landing time and exposes the zero gravity limit', () => {
  for (const g of [0, 9.81, 26]) {
    assert.equal(arc(-3, 4, 1, 1, g).x, 4)
    assert.equal(arc(-3, 4, 1, 1, g).y, contact)
    assert.equal(arc(-3, 4, 1, 0.5, g).y, contact + g / 8)
  }
})
test('registered choir uses vocal events, suppresses other registers and supports pitch-only sources', () => {
  const frame = fixture(),
    f = frame(12.1),
    hall = choir()
  try {
    hall.update(f)
    assert.equal(hall.metrics.activeVoices, 2)
    f.register = 2
    hall.update(f)
    assert.equal(hall.metrics.activeVoices, 1)
    assert.ok(
      choirActivity(f)
        .levels.slice(0, 6)
        .every((x) => x === 0),
    )
    f.register = 1
    assert.equal(choirActivity(f).count, 0)
    f.score = { ...f.score, notes: undefined, vocalPitch: [440] }
    f.register = -1
    assert.equal(choirActivity(f).color[9], 1)
  } finally {
    hall.dispose()
  }
})
test('percussion, pitch bends, propagation, camera tracking and quality are seekable', () => {
  const frame = fixture(),
    f = frame(22.25),
    cosmos = createCosmos()
  try {
    const music = influences(f)
    assert.equal(music.snare, 1)
    assert.equal(music.kickAge, 0.25)
    assert.equal(music.bend, 1)
    assert.equal(music.bass, 0.81)
    assert.equal(influences(frame(22)).snare, 0)
    f.target = 'guitar'
    const count = cosmos.update(f, defaults, 4, 1280, 720)
    const snapshot = { ...cosmos.metrics }
    const particle = (cosmos.scene.children[0] as any).material.uniforms.orbiters.value[2] as Vector3
    const p = particle.clone()
    cosmos.camera.updateMatrixWorld()
    p.project(cosmos.camera)
    assert.ok(Math.hypot(p.x, p.y) < 1e-6)
    assert.ok(cosmos.update({ ...f, quality: 3 }, { ...defaults, propagation: 2 }, 4, 1280, 720) > count)
    assert.equal(cosmos.metrics.shock, snapshot.shock * 2)
    assert.equal(cosmos.update(frame(31), defaults, 5, 1280, 720), 0)
    cosmos.update(f, defaults, 4, 1280, 720)
    assert.deepEqual(cosmos.metrics, snapshot)
  } finally {
    cosmos.dispose()
  }
})

test('star populations follow note attacks through seeks and fall back to available events', async () => {
  const { particleSources } = await import('../src/scenes/worldEvents.ts')
  const { score } = fixture()(22)
  assert.ok(particleSources(score, 0).every((n) => !n))
  const atAttack = particleSources(score, 22)
  assert.deepEqual(
    atAttack.map((n) => n?.instrument),
    ['guitar', 'bass', 'guitar', 'vocals', 'drums', 'piano'],
  )
  assert.equal(particleSources(score, 22.25)[4]?.midi, 38)
  assert.equal(particleSources(score, 22)[4]?.midi, 36)
})
