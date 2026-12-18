/** Periodic half-sample sine window. With a hop of N/2, w²[i] + w²[i+H] = 1. */
export const SIZE = 2048
const HOP = SIZE / 2
const TAU = 2 * Math.PI
const win = new Float64Array(SIZE)
const cosine = new Float64Array(HOP)
const sine = new Float64Array(HOP)
const reverse = new Uint16Array(SIZE)
let gain = 0
for (let i = 0; i < SIZE; i++) {
  gain += win[i] = Math.sin(((i + 0.5) * Math.PI) / SIZE)
  reverse[i] = (reverse[i >> 1] >> 1) | ((i & 1) * HOP)
  if (i < HOP) {
    cosine[i] = Math.cos((TAU * i) / SIZE)
    sine[i] = Math.sin((TAU * i) / SIZE)
  }
}

export interface Band {
  low: number
  high: number
  threshold: number
}
export interface Component {
  frequency: number
  amplitude: number
  phase: number
  contribution: number
}

/** Fixed size, no transient allocations in the worklet render path. */
export class Spectrum {
  private re = new Float64Array(SIZE)
  private im = new Float64Array(SIZE)
  private order = new Uint16Array(HOP + 1)
  private power = new Float64Array(HOP + 1)
  private mask = new Uint8Array(HOP + 1)
  private tail = new Float64Array(HOP)
  private block = new Float64Array(HOP)
  private blockStart = -Infinity
  private preceding = NaN

  private low = 0
  private high = HOP
  private floor = 0
  private eligible = 0
  private sorted = new Uint16Array(HOP + 1)
  private lastCount = 0
  private lastSolo = 0
  private lastSource?: Float32Array
  private lastRight?: Float32Array

  private omitted = 0
  private shift = 0
  edit(removeRank: number, phase: number) {
    if (this.omitted === removeRank && this.shift === phase) return
    this.omitted = removeRank
    this.shift = phase
    this.reset()
  }

  configure(rate: number, band: Band) {
    const low = Math.ceil((band.low * SIZE) / rate),
      high = Math.floor((band.high * SIZE) / rate),
      floor = (band.threshold * gain) ** 2
    if (this.low === low && this.high === high && this.floor === floor) return
    this.low = low
    this.high = high
    this.floor = floor
    this.reset()
  }

  private fft(inverse: boolean) {
    const { re, im } = this
    for (let i = 0; i < SIZE; i++) {
      const j = reverse[i]
      if (j <= i) continue
      const r = re[j],
        a = im[j]
      re[j] = re[i]
      im[j] = im[i]
      re[i] = r
      im[i] = a
    }
    for (let stride = 1; stride < SIZE; stride <<= 1) {
      const step = HOP / stride
      for (let start = 0; start < SIZE; start += 2 * stride) {
        for (let a = start, k = 0; a < start + stride; a++, k += step) {
          const b = a + stride
          const x = cosine[k],
            y = inverse ? sine[k] : -sine[k]
          const r = x * re[b] - y * im[b],
            v = x * im[b] + y * re[b]
          re[b] = re[a] - r
          im[b] = im[a] - v
          re[a] += r
          im[a] += v
        }
      }
    }
    // Inverse normalization is fused with synthesis windowing below.
  }

  private analyze(samples: Float32Array, start: number, count: number, right?: Float32Array) {
    const { re, im, order, power } = this
    im.fill(0)
    for (let i = 0; i < SIZE; i++) {
      const offset = start + i
      re[i] =
        offset < 0 || offset >= samples.length
          ? 0
          : win[i] * (right ? 0.5 * (samples[offset] + right[offset]) : samples[offset])
    }
    this.fft(false)
    let n = 0
    for (let k = this.low; k <= this.high; k++) {
      // Single-sided cosine amplitude. DC and Nyquist have no conjugate pair.
      const value = (re[k] ** 2 + im[k] ** 2) * (k === 0 || k === HOP ? 1 : 4)
      if (value < this.floor) continue
      power[k] = value
      order[n++] = k
    }
    this.eligible = Math.min(count, n)
    // Stable, allocation-free merge sort. No quadratic work at full resolution.
    let from = order,
      to = this.sorted
    for (let width = 1; width < n; width *= 2) {
      for (let j = 0; j < n; j += 2 * width) {
        let l = j,
          r = j + width
        const end = Math.min(n, j + 2 * width)
        for (let i = j; i < end; i++) {
          to[i] = r >= end || (l < j + width && power[from[l]] >= power[from[r]]) ? from[l++] : from[r++]
        }
      }
      const swap = from
      from = to
      to = swap
    }
    this.order = from
    this.sorted = to
    // Rank is local to each overlapping analysis window. Preserve conjugacy,
    // including the two strictly real DC and Nyquist coefficients.
    if (this.shift || this.omitted) {
      const c = Math.cos(this.shift),
        s = Math.sin(this.shift)
      for (let j = 0; j < this.eligible; j++) {
        const k = from[j]
        if (j + 1 === this.omitted) re[k] = im[k] = power[k] = 0
        else if (k !== 0 && k !== HOP) {
          const x = re[k],
            y = im[k]
          re[k] = x * c - y * s
          im[k] = x * s + y * c
        }
        if (k !== 0 && k !== HOP) {
          re[SIZE - k] = re[k]
          im[SIZE - k] = -im[k]
        }
      }
    }
  }

  components(samples: Float32Array, rate: number, time: number, count: number, right?: Float32Array) {
    const n = Math.min(HOP + 1, Math.max(1, Math.floor(count)))
    const center = Math.round((time * rate) / HOP) * HOP
    this.analyze(samples, center - HOP, n, right)
    const result: Component[] = []
    for (let i = 0; i < this.eligible; i++) {
      const k = this.order[i]
      const angle = Math.atan2(this.im[k], this.re[k]) + (TAU * k * (time * rate - center + HOP)) / SIZE
      result.push({
        frequency: (k * rate) / SIZE,
        amplitude: Math.sqrt(this.power[k]) / gain,
        phase: Math.atan2(Math.sin(angle), Math.cos(angle)),
        contribution: 0,
      })
    }
    // The monitored component is a rank, not a fixed frequency. Add the exact
    // contribution at the preceding PCM sample across BOTH overlapping windows.
    const sample = Math.floor(time * rate)
    const accumulate = (offset: number) => {
      const scale = win[offset] / SIZE
      for (let i = 0; i < Math.min(result.length, this.eligible); i++) {
        const k = this.order[i],
          a = (TAU * k * offset) / SIZE
        result[i].contribution +=
          scale * (k === 0 || k === HOP ? 1 : 2) * (this.re[k] * Math.cos(a) - this.im[k] * Math.sin(a))
      }
    }
    const offset = sample - center + HOP
    accumulate(offset)
    const other = offset >= HOP ? offset - HOP : offset + HOP
    this.analyze(samples, sample - other, n, right)
    accumulate(other)
    return result
  }

  private synth(samples: Float32Array, start: number, count: number, solo: number, right?: Float32Array) {
    this.analyze(samples, start, count, right)
    this.mask.fill(0)
    if (solo) {
      if (solo <= this.eligible) this.mask[this.order[solo - 1]] = 1
    } else for (let i = 0; i < this.eligible; i++) this.mask[this.order[i]] = 1
    for (let k = 0; k < SIZE; k++) {
      if (!this.mask[k <= HOP ? k : SIZE - k]) this.re[k] = this.im[k] = 0
    }
    this.fft(true)
  }

  reset() {
    this.blockStart = -Infinity
    this.lastSource = this.lastRight = undefined
  }

  /** Random-access inverse STFT. Retain only the trailing half of the previous window. */
  sample(samples: Float32Array, i: number, count: number, solo = 0, right?: Float32Array) {
    if (
      count !== this.lastCount ||
      solo !== this.lastSolo ||
      samples !== this.lastSource ||
      right !== this.lastRight
    ) {
      this.reset()
      this.lastCount = count
      this.lastSolo = solo
      this.lastSource = samples
      this.lastRight = right
    }
    // Fractional resampling may request the sample just before the current block.
    if (i === this.blockStart - 1 && Number.isFinite(this.preceding)) return this.preceding
    if (i < this.blockStart || i >= this.blockStart + HOP) {
      const start = Math.floor(i / HOP) * HOP
      this.preceding = start === this.blockStart + HOP ? this.block[HOP - 1] : NaN
      if (start !== this.blockStart + HOP) {
        this.synth(samples, start - HOP, count, solo, right)
        for (let j = 0; j < HOP; j++) this.tail[j] = this.re[j + HOP] * win[j + HOP]
      }
      this.synth(samples, start, count, solo, right)
      for (let j = 0; j < HOP; j++) {
        this.block[j] = (this.tail[j] + this.re[j] * win[j]) / SIZE
        this.tail[j] = this.re[j + HOP] * win[j + HOP]
      }
      this.blockStart = start
    }
    return this.block[i - this.blockStart]
  }
}
