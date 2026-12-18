import test from 'node:test'
import assert from 'node:assert/strict'
import { Spectrum, SIZE } from '../src/audio/fft.ts'
import { positionAt } from '../src/audio/clock.ts'
import { encode, decode, morse, packetize, Receiver } from '../src/audio/protocol.ts'

test('clock clamps, respects source rate, handles many loops and arbitrary time queries', () => {
  const anchor = { when: 3, position: 4, rate: 0.5, duration: 40, loop: null }
  assert.equal(positionAt(2, anchor), 4)
  assert.equal(positionAt(43, anchor), 24)
  assert.equal(positionAt(99, anchor), 40)
  assert.equal(positionAt(39, { ...anchor, loop: [3, 9] }), 4)
  assert.equal(positionAt(13, { ...anchor, loop: [3, 9] }), 3)
})

test('dominant bin recovers true amplitude and cosine phase', () => {
  const s = new Spectrum(),
    rate = 44100
  const x = Float32Array.from(
    { length: 5 * SIZE },
    (_, i) => 0.63 * Math.cos((i * 2 * Math.PI * 31) / SIZE - 1.2),
  )
  for (const i of [SIZE + 1, 2.25 * SIZE, 3.62 * SIZE]) {
    const [{ frequency, amplitude, phase }] = s.components(x, rate, i / rate, 12)
    assert.equal(frequency, (rate * 31) / SIZE)
    assert.ok(Math.abs(0.63 - amplitude) < 0.0002)
    assert.ok(Math.abs(Math.cos((i * 2 * Math.PI * 31) / SIZE - 1.2) - Math.cos(phase)) < 0.0002)
  }
})

test('inverse transform with complete conjugate pairs reconstructs nonperiodic input and random seeks', () => {
  const s = new Spectrum()
  const x = Float32Array.from(
    { length: SIZE * 7 + 112 },
    (_, i) => Math.cos(i * i * 0.0032) * 0.3 + 0.2 * Math.sin(i * 0.45 + 0.1) + 0.1,
  )
  for (let i = 0; i < x.length; i++) assert.ok(Math.abs(s.sample(x, i, SIZE / 2 + 1) - x[i]) < 1e-12)
  for (const i of [12, 2973, 9311, 17, 4037, x.length - 1])
    assert.ok(Math.abs(s.sample(x, i, SIZE / 2 + 1) - x[i]) < 1e-12)
})

test('rank isolation suppresses the competing tone', () => {
  const s = new Spectrum()
  const x = Float32Array.from(
    { length: SIZE * 3 },
    (_, i) => 0.7 * Math.cos((i * 2 * Math.PI * 48) / SIZE) + 0.3 * Math.sin((i * 2 * Math.PI * 22) / SIZE),
  )
  let foreground = 0,
    background = 0
  for (let i = SIZE; i < 2 * SIZE; i++) {
    const r = s.sample(x, i, 20, 1)
    foreground += r * Math.cos((i * 2 * Math.PI * 48) / SIZE)
    background += r * Math.sin((i * 2 * Math.PI * 22) / SIZE)
  }
  assert.ok(foreground > 100 * Math.abs(background))
})

test('telegraph codes respect letter and word boundaries', () => {
  assert.equal(morse('SOS 1'), '... --- ... / .----')
  assert.throws(() => morse('ç'))
})

test('protocol round trip including max fields, rejects invalid records and truncation', () => {
  const events = [
    { ms: 0, channel: 0, hz10: 123, level: 0, units: 1 },
    { ms: 0xffffffff, channel: 2, hz10: 65535, level: 255, units: 63 },
  ]
  const bytes = encode(events)
  assert.equal(bytes.length, 16)
  assert.deepEqual(decode(bytes), events)
  assert.throws(() => decode(bytes.subarray(1)))
  assert.throws(() => encode([...events].reverse()))
  assert.throws(() => encode([{ ...events[0], channel: 3 }]))
  bytes[7] = 192
  assert.throws(() => decode(bytes))
})

test('feature packets drive three nonzero, deterministic oscillators after seeking', () => {
  const score = {
    fps: 1,
    duration: 2,
    onsets: [0, 0.5, 1],
    beats: [0, 0.5],
    pitch: [480, 500],
    chroma: [
      [1, 0.2],
      [0.2, 1],
    ],
    rms: [0.5, 0.5],
    mid: [0.5, 0.5],
    high: [0.5, 0.5],
    bass: [0.4, 0.4],
    flux: [0.6, 0.6],
  }
  const events = decode(packetize(score))
  const rx = new Receiver(events)
  const settings = { tune: 600, unit: 0.08, noise: 0, offset: 0 }
  for (let channel = 0; channel < 3; channel++)
    for (const mode of ['pulse', 'morse', 'hybrid']) {
      const signal = rx.sample(channel, mode, 0.012789, settings)
      assert.ok(Math.abs(signal) > 1e-5)
      rx.sample(channel, mode, 1.5, settings)
      assert.equal(rx.sample(channel, mode, 0.012789, settings), signal)
    }
})

test('separated activation and vocal pitch estimates affect musical packet data', () => {
  const score = {
    fps: 1,
    duration: 1,
    onsets: [0],
    beats: [0],
    pitch: [480],
    chroma: [[1, 0.2]],
    rms: [0.5],
    mid: [0.5],
    high: [0.5],
    bass: [0.4],
    flux: [0.6],
  }
  const raw = decode(packetize(score))
  const estimates = decode(
    packetize({ ...score, vocalPitch: [310], activation: { vocals: [0.9], bass: [0.1], drums: [1] } }),
  )
  assert.equal(raw[0].hz10, 4800)
  assert.equal(estimates[0].hz10, 6200)
  assert.ok(raw[1].level > estimates[1].level)
  assert.ok(raw[2].level < estimates[2].level)
})

test('low-speed fractional sample reads preserve overlap-add values across hop boundaries', () => {
  const s = new Spectrum()
  const x = Float32Array.from({ length: SIZE * 5 }, (_, i) => Math.cos(i * i * 0.00071))
  for (let n = 0; n < 4 * SIZE; n++) {
    const i = Math.floor(n * 0.45)
    for (const offset of [i, i + 1])
      assert.ok(Math.abs(s.sample(x, offset, SIZE / 2 + 1) - x[offset]) < 1e-12)
  }
})
