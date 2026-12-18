import test from 'node:test'
import assert from 'node:assert/strict'
import { NoteSynth } from '../src/audio/voices.ts'
import { realityDefaults } from '../src/audio/realities.ts'
import { OneBit } from '../src/audio/oneBit.ts'
import { Spectrum } from '../src/audio/fft.ts'

const note = { time: 1, duration: 2, instrument: 'piano', midi: 69, bend: [], velocity: 124, register: 0 }
const rate = 48000
const rms = (values: number[]) => Math.sqrt(values.reduce((sum, y) => sum + y * y, 0) / values.length)
test('Contacts, plucks, impacts and comb pins have distinct seekable responses', () => {
  const responses = new Set<string>()
  for (const mode of ['synth', 'machine', 'box', 'retro', 'network'] as const) {
    for (const instrument of ['bass', 'guitar', 'drums', 'vocals', 'piano', 'other']) {
      const s = new NoteSynth([{ ...note, instrument }])
      assert.equal(s.sample(1 - 1 / rate, 'all', -1, mode), 0)
      const y = Array.from({ length: 2400 }, (_, i) => s.sample(1 + i / rate, 'all', -1, mode))
      assert.ok(rms(y) > 0.001)
      assert.equal(s.report().voices, 1)
      assert.equal(s.sample(3, 'all', -1, mode), 0)
      assert.equal(s.report().voices, 0)
      assert.equal(s.sample(1 + 1301 / rate, 'all', -1, mode), y[1301])
      if (mode === 'machine') responses.add(y.join(','))
    }
  }
  assert.equal(responses.size, 5) // vocals and other hit the chime bank
})

test('PSG profile caps the chip, honours voice limits and disallows noise on demand', () => {
  const chip = new NoteSynth(Array.from({ length: 22 }, (_, i) => ({ ...note, midi: 40 + i })))
  for (const [profile, n] of [
    ['psg', 3],
    ['chip', 4],
    ['fm', 6],
    ['expanded', 16],
  ] as const) {
    chip.sample(1.05, 'all', -1, 'retro', { ...realityDefaults, profile, voices: 16 })
    assert.equal(chip.report().voices, n)
    chip.sample(1.05, 'all', -1, 'retro', { ...realityDefaults, profile, voices: 1 })
    assert.equal(chip.report().instructions.length, 1)
  }
  const drums = new NoteSynth([{ ...note, instrument: 'drums' }])
  assert.equal(drums.sample(1.01, 'all', -1, 'retro', { ...realityDefaults, noise: false }), 0)
})
test('One-bit density encodes the input and decimated output is bounded', () => {
  for (const bitMode of ['sign', 'pdm', 'sigma', 'filtered'] as const) {
    const b = new OneBit(),
      o = { ...realityDefaults, bitMode, shape: 1 }
    b.configure(rate, o)
    for (let n = 0; n < 2048; n++) b.sample(0.5, n / rate, o)
    const r = b.report()
    assert.match(r.bits, /^[01]{128}$/)
    assert.equal(r.density, bitMode === 'sign' ? 1 : 0.75)
    assert.equal(r.processedRate, rate * (bitMode === 'sign' ? 1 : o.oversample))
    const samples = Array.from({ length: rate / 8 }, (_, i) =>
      b.sample(0.4 * Math.cos((i * 440 * 2 * Math.PI) / rate), i / rate, o),
    )
    assert.ok(samples.every((x) => Math.abs(x) <= 0.75))
    assert.ok(rms(samples) > 0.03)
    if (bitMode !== 'sign') assert.ok(b.report().error < 0.15)
    assert.ok(b.report().noiseSpectrum.every(Number.isFinite))
  }
})
test('Fourier rank removal and phase rotation affect both the monitor and audio', () => {
  const x = Float32Array.from(
    { length: 8192 },
    (_, i) => 0.52 * Math.sin(i * 0.06) + 0.17 * Math.cos(i * 0.107),
  )
  const fft = new Spectrum()
  const dry = fft.sample(x, 3001, 1025)
  fft.edit(1, 0)
  assert.equal(fft.sample(x, 3001, 1025, 1), 0)
  assert.notEqual(fft.sample(x, 3001, 1025), dry)
  assert.equal(fft.components(x, rate, 3001 / rate, 12)[0].amplitude, 0)
  fft.edit(0, Math.PI / 2)
  const edited = fft.sample(x, 3001, 1025)
  const sum = fft.components(x, rate, 3001 / rate, 1025).reduce((s, c) => s + c.contribution, 0)
  assert.ok(Math.abs(sum - edited) < 1e-10)
  assert.notEqual(edited, dry)
  fft.edit(0, 0)
  assert.equal(fft.sample(x, 3001, 1025), dry)
})
