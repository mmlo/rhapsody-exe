import type { RealityOptions } from './realities'

// Small, bounded monitor window, independent of track duration.
// Accumulators advance at the oversampled rate. Only the filtered, decimated
// waveform can reach the speakers. Never send the raw 1-bit signal to output.
export class OneBit {
  private prev = 0
  private integrator = 0
  private dc = 0
  private stage1 = 0
  private stage2 = 0
  private stage3 = 0
  private coefficient = 0
  private dcCoeff = 0
  private bits = new Uint8Array(128)
  private errors = new Float32Array(256)
  private cursor = 0
  private frames = 0
  private os = 1
  private rate = 44100
  private lastTime = -Infinity
  private last = 0
  configure(rate: number, o: RealityOptions) {
    this.rate = rate
    this.os = o.bitMode === 'sign' ? 1 : o.oversample
    const cutoff = Math.min(rate * 0.38, o.cutoff)
    this.coefficient = 1 - Math.exp((-2 * Math.PI * cutoff) / (rate * this.os))
    this.dcCoeff = 1 - Math.exp((-2 * Math.PI * 15) / rate)
    this.integrator = 0
    this.lastTime = -Infinity
  }
  sample(x: number, time: number, o: RealityOptions) {
    if (time < this.lastTime || time - this.lastTime > 0.001) {
      this.dc =
        this.stage1 =
        this.stage2 =
        this.stage3 =
        this.integrator =
        this.prev =
        this.cursor =
        this.frames =
          0
      this.errors.fill(0)
      this.bits.fill(0)
    }
    this.lastTime = time
    x = Math.max(-0.995, Math.min(0.995, x))
    let sum = 0
    const alpha = this.coefficient
    for (let j = 1; j <= this.os; j++) {
      const target = this.prev + ((x - this.prev) * j) / this.os
      let bit = 0
      if (o.bitMode === 'sign') bit = target > 0 ? 1 : 0
      else if (o.bitMode === 'pdm') {
        this.integrator += (target + 1) * 0.5
        bit = this.integrator >= 1 ? 1 : 0
        this.integrator -= bit
      } else {
        const value = target + o.shape * this.integrator
        bit = value >= 0 ? 1 : 0
        this.integrator = value - (2 * bit - 1)
      }
      this.bits[this.cursor++ & 127] = bit
      this.stage1 += alpha * (2 * bit - 1 - this.stage1)
      this.stage2 += alpha * (this.stage1 - this.stage2)
      this.stage3 += alpha * (this.stage2 - this.stage3)
      sum += o.bitMode === 'filtered' ? this.stage3 : this.stage2
    }
    this.prev = x
    const signal = sum / this.os
    this.dc += this.dcCoeff * (signal - this.dc)
    this.last = signal - this.dc
    this.errors[this.frames++ & 255] = this.last - x
    return Math.max(-0.75, Math.min(0.75, this.last * (o.bitMode === 'sign' ? 0.16 : 0.82)))
  }
  report() {
    let bits = '',
      ones = 0,
      power = 0
    for (let i = 0; i < 128; i++) {
      const value = this.bits[(this.cursor + i) & 127]
      bits += value
      ones += value
    }
    for (const v of this.errors) power += v * v
    // Hann-window DFT of 64 most recent output error samples, positive bins.
    const noiseSpectrum = Array.from({ length: 32 }, (_, i) => {
      let re = 0,
        im = 0
      for (let n = 0; n < 64; n++) {
        const y = this.errors[(this.frames + n - 64) & 255] * (1 - Math.cos((n * Math.PI) / 32)) * 0.5
        const a = (Math.PI * n * i) / 32
        re += y * Math.cos(a)
        im -= y * Math.sin(a)
      }
      return (Math.hypot(re, im) * (i ? 2 : 1)) / 32
    })
    return {
      bits,
      density: ones / 128,
      error: Math.sqrt(power / 256),
      reconstruction: this.last,
      noiseSpectrum,
      processedRate: this.os * this.rate,
    }
  }
}
