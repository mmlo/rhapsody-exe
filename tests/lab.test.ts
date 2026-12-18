import assert from 'node:assert/strict'
import test from 'node:test'
import { Spectrum, SIZE } from '../src/audio/fft.ts'
import {
  decodeMorse,
  decodeUnits,
  keyMessage,
  morse,
  receiveFrame,
  packetize,
  decode,
} from '../src/audio/protocol.ts'
import { NoteSynth } from '../src/audio/voices.ts'

const rate = 44100
const signal = Float32Array.from(
  { length: SIZE * 5 },
  (_, i) =>
    0.6 * Math.cos((i * 2 * Math.PI * 31) / SIZE + 0.3) + 0.26 * Math.sin((i * 2 * Math.PI * 120) / SIZE),
)
test('Two tones, full inverse RMS, filtered inverse, cache and hop boundary', () => {
  const s = new Spectrum()
  const t = (2 * SIZE) / rate
  const tones = s.components(signal, rate, t, 2)
  assert.deepEqual(
    tones.map((v) => v.frequency),
    [(31 * rate) / SIZE, (120 * rate) / SIZE],
  )
  assert.ok(Math.abs(tones[1].amplitude - 0.26) < 0.0001)
  assert.ok(Math.abs(tones[0].phase - 0.3) < 0.0001)
  for (const i of [100, 2201, 3001, 4313, 5225]) {
    const current = s.components(signal, rate, (i + 0.3) / rate, 12)
    for (let rank = 1; rank <= 12; rank++)
      assert.ok(Math.abs(current[rank - 1].contribution - s.sample(signal, i, 12, rank)) < 1e-12)
  }
  let error = 0,
    limited = 0
  for (let i = SIZE; i < SIZE * 4; i++) error += (s.sample(signal, i, 1025) - signal[i]) ** 2
  for (let i = SIZE; i < SIZE * 4; i++) limited += (s.sample(signal, i, 1) - signal[i]) ** 2
  assert.ok(Math.sqrt(error / (3 * SIZE)) < 1e-12)
  assert.ok(limited > 1)
  s.configure(rate, { low: 2000, high: 3000, threshold: 0.2 })
  assert.deepEqual(
    s.components(signal, rate, t, 20).map((v) => v.frequency),
    [(120 * rate) / SIZE],
  )
  assert.ok(Math.abs(s.sample(signal, 2 * SIZE + 4, 20)) > 0.01)
  assert.equal(s.sample(signal, 2 * SIZE + 4, 20, 2), 0)
  s.configure(rate, { low: 2000, high: 3000, threshold: 0.3 })
  assert.equal(s.sample(signal, 2 * SIZE + 4, 20), 0)
})
test('Standard character timing and Morse round trip', () => {
  assert.equal(keyMessage('AT E').keyed.join(''), '10111000111000000010000000')
  const msg = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789'
  assert.equal(decodeMorse(morse(msg)), msg)
  assert.equal(decodeUnits(keyMessage(msg).keyed), msg)
  assert.throws(() => decodeUnits([1, 1]))
  assert.throws(() => decodeMorse('......'))
})
test('Hybrid frame recovered from carrier samples with interference, loses distant carrier', () => {
  const radio = { unit: 0.08, noise: 0.05, offset: 0, tune: 600, text: 'NEW SKY 24', interference: 0.02 }
  const frame = receiveFrame(radio)
  assert.equal(frame.errors, 0)
  assert.equal(frame.text, radio.text)
  assert.ok(receiveFrame({ ...radio, tune: 1200, offset: -250 }).errors > 0)
})
const note = {
  time: 1,
  duration: 1,
  midi: 69,
  instrument: 'vocals',
  velocity: 115,
  bend: [0, 2, -1],
  register: 2,
}
const notes = [note, { ...note, instrument: 'bass', midi: 45 }, { ...note, instrument: 'guitar', midi: 60 }]
test('Note synthesis deterministic after seek, polyphony, vocal isolation and pitch bend', () => {
  const synth = new NoteSynth(notes)
  const t = 1.347
  assert.equal(synth.sample(0.3), 0)
  const y = synth.sample(t, 'vocals', 2)
  assert.ok(Math.abs(y) > 0.001)
  assert.notEqual(synth.sample(t), y)
  assert.equal(synth.sample(t, 'vocals', 1), 0)
  assert.equal(synth.sample(2.4), 0)
  assert.equal(synth.sample(t, 'vocals', 2), y)
  assert.notEqual(new NoteSynth([{ ...note, bend: [] }]).sample(t), y)
  assert.ok(Math.abs(synth.sample(1.5000001) - synth.sample(1.4999999)) < 0.001)
})
test('Telegraph sends simultaneous notes and their velocities in distinct channels', () => {
  const events = decode(packetize({ notes, duration: 3, rms: [0.3], fps: 1 } as any))
  assert.deepEqual(
    events.map((e) => e.channel),
    [0, 1, 2],
  )
  assert.equal(events[0].hz10, 4400)
  assert.equal(events[1].hz10, 1100)
  assert.equal(events[0].level, 231)
  assert.equal(events[2].ms, 1000)
})
