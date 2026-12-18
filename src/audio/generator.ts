import { NoteSynth } from './voices'
import { Spectrum } from './fft'
import { Receiver, decode } from './protocol'
import { fadeTime, positionAt, type Command } from './clock'
import { OneBit } from './oneBit'
import { silentReport } from './realities'

declare const currentTime: number
declare const sampleRate: number
declare class AudioWorkletProcessor {
  port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof Synth): void

class Synth extends AudioWorkletProcessor {
  private synth = new NoteSynth([])
  private staged?: NoteSynth
  private receiver = new Receiver([])
  private samples = new Float32Array(0)
  private sourceRate = 44100
  private spectrum = new Spectrum()
  private bits = new OneBit()
  private current?: Command
  private pending?: Command
  private done = false
  private reportAt = 0
  constructor() {
    super()
    this.port.onmessage = ({ data }) => {
      if (data.type === 'events') this.receiver = new Receiver(decode(data.bytes))
      else if (data.type === 'notes') this.staged = new NoteSynth(data.notes)
      else if (data.type === 'samples') {
        this.samples = data.samples
        this.sourceRate = data.rate
        this.spectrum.reset()
      } else if (data.type === 'close') this.done = true
      else this.pending = data
    }
  }
  process(_input: Float32Array[][], output: Float32Array[][]) {
    if (this.done) return false
    if (!this.pending && !this.current) return true
    for (let i = 0; i < output[0][0].length; i++) {
      const now = currentTime + i / sampleRate
      if (this.pending && now >= this.pending.when) {
        const next = this.pending
        if (next.count !== this.current?.count || next.solo !== this.current?.solo) this.spectrum.reset()
        this.spectrum.configure(this.sourceRate, next.band)
        this.spectrum.edit(next.options.removeRank, next.options.phase)
        if (next.mode === 'bit') this.bits.configure(sampleRate, next.options)
        if (this.staged) {
          this.synth = this.staged
          this.staged = undefined
        }
        this.current = next.mode === 'off' ? undefined : next
        this.pending = undefined
        this.reportAt = 0
      }
      const c = this.current
      if (!c) continue
      const t = positionAt(now, c)
      if (t >= c.duration) {
        this.current = undefined
        continue
      }
      const remaining = this.pending ? this.pending.when - now : Infinity
      const up = Math.min(1, (now - c.when) / fadeTime)
      const down = Math.min(1, remaining / fadeTime)
      let fade = Math.min(
        c.equalPower ? Math.sin((up * Math.PI) / 2) : up,
        this.pending?.equalPower ? Math.sin((down * Math.PI) / 2) : down,
        (c.duration - t) / (c.rate * fadeTime),
      )
      if (c.loop) fade = Math.min(fade, 200 * Math.min(t - c.loop[0], c.loop[1] - t))
      if (
        c.mode === 'synth' ||
        c.mode === 'machine' ||
        c.mode === 'retro' ||
        c.mode === 'box' ||
        c.mode === 'network'
      ) {
        output[3][0][i] =
          fade *
          this.synth.sample(
            t,
            c.mode === 'synth' ? c.instrument : 'all',
            c.mode === 'synth' ? c.register : -1,
            c.mode,
            c.options,
          )
      } else if (c.mode === 'fourier' || c.mode === 'bit') {
        const exact = t * this.sourceRate,
          left = Math.floor(exact)
        if (c.mode === 'bit') {
          const a = this.samples[left] ?? 0,
            b = this.samples[left + 1] ?? a
          output[5][0][i] = fade * this.bits.sample(a + (b - a) * (exact - left), t, c.options)
        } else {
          const a = this.spectrum.sample(this.samples, left, c.count, c.solo)
          const b = this.spectrum.sample(this.samples, left + 1, c.count, c.solo)
          output[4][0][i] = fade * (a + (b - a) * (exact - left))
        }
      } else if (c.mode === 'morse' || c.mode === 'pulse' || c.mode === 'hybrid') {
        for (let channel = 0; channel < 3; channel++)
          output[channel][0][i] = fade * this.receiver.sample(channel, c.mode, t, c.radio)
      }
    }
    if (currentTime >= this.reportAt) {
      this.reportAt = currentTime + 0.075
      const mode = this.current?.mode
      const stats = silentReport()
      if (mode === 'bit') Object.assign(stats, this.bits.report())
      if (mode === 'machine' || mode === 'box' || mode === 'synth' || mode === 'network' || mode === 'retro')
        Object.assign(stats, this.synth.report())
      if (mode === 'morse' || mode === 'hybrid' || mode === 'pulse') stats.oscillators = 3
      this.port.postMessage({ mode, ...stats })
    }
    return true
  }
}
registerProcessor('rhapsody-synth', Synth)
