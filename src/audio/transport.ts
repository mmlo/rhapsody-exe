import { pack } from './plan'
import { realityDefaults, silentReport, type RealityOptions } from './realities'
import type { Score, NoteEvent } from '../types'
import { fadeTime, positionAt, type Command, type Mode, type Loop, type Anchor } from './clock'
import { Spectrum, SIZE, type Band } from './fft'
import { beacon, carriers, decode, message, packetize, type Pulse, type Radio } from './protocol'
import synthURL from './generator.ts?worker&url'

export type { Mode, Loop, Radio }
export interface Channel {
  volume: number
  pan: number
  mute: boolean
  solo: boolean
}

const defaults = (): Channel => ({ volume: 1, pan: 0, mute: false, solo: false })
const limit = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min
const recorded = (mode: Mode) => mode === 'master' || mode === 'stems'
const derived = (mode: Mode) => recorded(mode) || mode === 'fourier' || mode === 'bit'
// Piecewise ramps permit cancellation during fast consecutive comparisons.
function fade(param: AudioParam, from: number, to: number, start: number, power: boolean) {
  param.setValueAtTime(from, start)
  if (!power) param.linearRampToValueAtTime(to, start + fadeTime)
  else
    for (let j = 1; j <= 16; j++) {
      const phi = (Math.PI * j) / 32
      param.linearRampToValueAtTime(from * Math.cos(phi) + to * Math.sin(phi), start + (fadeTime * j) / 16)
    }
}
function smooth(param: AudioParam, value: number, time: number) {
  if ('cancelAndHoldAtTime' in param && typeof param.cancelAndHoldAtTime === 'function')
    param.cancelAndHoldAtTime(time)
  else {
    const from = param.value
    param.cancelScheduledValues(time)
    param.setValueAtTime(from, time)
  }
  param.linearRampToValueAtTime(value, time + 0.021)
}

class Strip {
  input: GainNode
  private panner: StereoPannerNode
  private stereo: GainNode
  private binaural?: PannerNode
  private spatialGain?: GainNode
  private ready = false
  private level: AnalyserNode
  private sample = new Float32Array(512)
  meter() {
    this.level.getFloatTimeDomainData(this.sample)
    let peak = 0
    for (const value of this.sample) peak = Math.max(peak, Math.abs(value))
    return peak
  }
  private probe?: AnalyserNode
  private timer?: number
  private destination: AudioNode
  constructor(ctx: AudioContext, destination: AudioNode) {
    this.destination = destination
    this.input = ctx.createGain()
    this.level = ctx.createAnalyser()
    this.level.fftSize = 512
    this.input.connect(this.level)
    this.panner = ctx.createStereoPanner()
    this.stereo = ctx.createGain()
    this.input.connect(this.panner).connect(this.stereo).connect(destination)
  }
  apply(c: Channel, audible: boolean, spatial: boolean) {
    const ctx = this.input.context
    const t = ctx.currentTime
    smooth(this.input.gain, audible ? c.volume : 0, t)
    smooth(this.panner.pan, c.pan, t)
    if (spatial && !this.binaural) {
      this.binaural = ctx.createPanner()
      this.binaural.panningModel = 'HRTF'
      this.spatialGain = ctx.createGain()
      this.spatialGain.gain.value = 0
      this.input.connect(this.binaural).connect(this.spatialGain).connect(this.destination)
    }
    if (this.binaural && this.spatialGain) {
      smooth(this.binaural.positionX, Math.sin(c.pan * 1.48), t)
      smooth(this.binaural.positionZ, -Math.cos(c.pan * 1.48), t)
      // Some browsers emit silence while loading the HRTF impulse responses.
      // Keep stereo active until this channel has produced real binaural output.
      if (spatial && audible && c.volume && !this.ready && !this.probe) {
        const probe = (this.probe = ctx.createAnalyser())
        probe.fftSize = 512
        const values = new Float32Array(probe.fftSize)
        this.binaural.connect(probe)
        const check = () => {
          probe.getFloatTimeDomainData(values)
          if (values.some((v) => Math.abs(v) > 0.00001)) {
            this.ready = true
            this.stopProbe()
            this.blend(true)
          } else this.timer = window.setTimeout(check, 60)
        }
        this.timer = window.setTimeout(check, 30)
      } else if (!spatial || !audible || !c.volume) this.stopProbe()
      this.blend(spatial && this.ready)
    }
  }
  private blend(spatial: boolean) {
    const t = this.input.context.currentTime
    smooth(this.stereo.gain, spatial ? 0 : 1, t)
    smooth(this.spatialGain!.gain, spatial ? 1 : 0, t)
  }
  private stopProbe() {
    if (this.timer !== undefined) window.clearTimeout(this.timer)
    if (this.probe) this.binaural?.disconnect(this.probe)
    this.probe = undefined
    this.timer = undefined
  }
  disconnect() {
    this.stopProbe()
    this.level.disconnect()
    this.input.disconnect()
    this.panner.disconnect()
    this.stereo.disconnect()
    this.binaural?.disconnect()
    this.spatialGain?.disconnect()
  }
}

// Each feed has its own post-gate meter before the listener's overall volume.
// Analyse the actual samples, including residual tails during transitions.
class Bus {
  input: GainNode
  analyser: AnalyserNode
  frame = new Float32Array(1024)
  constructor(ctx: AudioContext, output: AudioNode) {
    this.input = ctx.createGain()
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = this.frame.length
    this.input.connect(this.analyser).connect(output)
  }
  rms() {
    this.analyser.getFloatTimeDomainData(this.frame)
    let power = 0
    for (const v of this.frame) power += v * v
    return Math.sqrt(power / this.frame.length)
  }
}
type Voice = { source: AudioBufferSourceNode; gain: GainNode; envelope?: AudioBufferSourceNode }

export class Transport {
  readonly context: AudioContext
  readonly analyser: AnalyserNode
  private output: GainNode
  private buses: Record<'master' | 'stems' | 'synthesis' | 'spectral' | 'bit', Bus>
  private proofFrame = new Float32Array(2048)
  private status = silentReport()
  private plan?: NoteEvent[]
  options: RealityOptions = { ...realityDefaults }
  recordedMuted = false
  private spectrum = new Spectrum()
  private score!: Score
  private base = './'
  private strips = new Map<string, Strip>()
  private voices: Voice[] = []
  private anchor: Anchor = { position: 0, when: 0, rate: 1, duration: 0, loop: null }
  private active = false
  private worklet?: AudioWorkletNode
  private module?: Promise<void>
  private sentSamples = false
  private events: Pulse[] = []
  private stems = new Map<string, AudioBuffer>()
  private pendingStems?: Promise<void>
  private loading = new AbortController()
  private revision = 0
  private playbackID = 0
  private loopEnvelope?: AudioBuffer
  private spatial = false
  private count = 12
  private solo = 0
  synthInstrument = 'all'
  synthRegister = -1
  band: Band = { low: 0, high: 22050, threshold: 0 }
  timeZoom = 1
  inspected = 1
  private preview = new Spectrum()

  buffer!: AudioBuffer
  mode: Mode = 'master'
  mix: Record<string, Channel> = {}
  volume = 0.8
  muted = false
  radio: Radio = { tune: 600, unit: 0.08, noise: 0.05, offset: 0, interference: 0.02, text: beacon }

  constructor() {
    const ctx = (this.context = new AudioContext({ latencyHint: 'interactive' }))
    this.output = ctx.createGain()
    this.output.gain.value = this.volume
    const bus = () => new Bus(ctx, this.output)
    this.buses = { master: bus(), stems: bus(), synthesis: bus(), spectral: bus(), bit: bus() }
    const guard = ctx.createDynamicsCompressor()
    guard.threshold.value = -3
    guard.knee.value = 2
    guard.ratio.value = 20
    guard.attack.value = 0.002
    guard.release.value = 0.12
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = 2048
    this.analyser.smoothingTimeConstant = 0.68
    this.output.connect(guard).connect(this.analyser).connect(ctx.destination)
    document.addEventListener('visibilitychange', this.recover)
    document.addEventListener('pointerdown', this.recover)
    ctx.addEventListener('statechange', this.recover)
    ctx.addEventListener('sinkchange', this.recover)
  }
  private recover = () => {
    if (
      document.visibilityState === 'visible' &&
      this.active &&
      this.context.state !== 'running' &&
      this.context.state !== 'closed'
    )
      void this.context.resume().catch(() => {
        /* Retry on the next gesture. */
      })
  }
  async decode(bytes: ArrayBuffer) {
    return new OfflineAudioContext(2, 1, 44100).decodeAudioData(bytes)
  }
  load(buffer: AudioBuffer, score: Score, base = './', layers?: Record<string, Float32Array<ArrayBuffer>>) {
    this.pause()
    this.releaseTrack()
    this.buffer = buffer
    this.score = score
    this.options = { ...realityDefaults }
    this.setRecordedMuted(false)
    this.spectrum.edit(0, 0)
    this.preview.edit(0, 0)
    if (layers) {
      for (const [name, data] of Object.entries(layers)) {
        if (data.length !== buffer.length) throw new Error('Layer duration mismatch: ' + name)
        const b = this.context.createBuffer(1, data.length, buffer.sampleRate)
        b.copyToChannel(data, 0)
        this.stems.set(name, b)
        this.strip(name)
      }
    }
    this.synthInstrument = 'all'
    this.synthRegister = -1
    this.preview.reset()
    this.band = { low: 0, high: buffer.sampleRate / 2, threshold: 0 }
    this.spectrum.configure(buffer.sampleRate, this.band)
    this.preview.configure(buffer.sampleRate, this.band)
    this.base = base
    this.mode = 'master'
    this.anchor = { position: 0, when: 0, duration: buffer.duration, rate: 1, loop: null }
    this.mix = Object.fromEntries(
      [...Object.keys(score.stems ?? {}), ...carriers].map((k) => [k, defaults()]),
    )
  }
  proof() {
    this.analyser.getFloatTimeDomainData(this.proofFrame)
    let power = 0
    for (const v of this.proofFrame) power += v * v
    let bytes = this.buffer
      ? this.buffer.length * 4 * (this.buffer.numberOfChannels + Number(this.sentSamples))
      : 0
    for (const b of this.stems.values()) bytes += b.length * 4 * b.numberOfChannels
    const b = this.buses
    return {
      ...(this.playing ? this.status : silentReport()),
      master: b.master.rms(),
      stems: b.stems.rms(),
      synthesis: b.synthesis.rms(),
      spectral: b.spectral.rms(),
      bit: b.bit.rms(),
      output: Math.sqrt(power / this.proofFrame.length),
      recordedMuted: this.recordedMuted,
      stemCount: this.stems.size,
      pcmMiB: bytes / 1048576,
      latencyMs: 1000 * ((this.context.baseLatency || 0) + (this.context.outputLatency || 0) + 0.006),
    }
  }
  setRecordedMuted(value: boolean) {
    this.recordedMuted = value
    const { master, stems, spectral, bit } = this.buses
    for (const bus of [master, stems, spectral, bit])
      smooth(bus.input.gain, value ? 0 : 1, this.context.currentTime)
  }
  private sendPlan(node: AudioWorkletNode) {
    const notes = pack(this.plan ?? this.score.notes ?? [])
    node.port.postMessage({ type: 'notes', notes }, [notes.fields.buffer, notes.bends.buffer])
  }
  setPlan(notes?: NoteEvent[]) {
    if (this.plan === notes) return
    this.plan = notes
    if (!this.worklet) return
    this.sendPlan(this.worklet)
    if (['machine', 'network', 'box', 'synth', 'retro'].includes(this.mode)) this.updateSynth()
  }
  setRealityOptions(patch: Partial<RealityOptions>) {
    const o = { ...this.options, ...patch }
    this.options = {
      ...o,
      voices: Math.round(limit(o.voices, 1, 16)),
      duty: limit(o.duty, 0.05, 0.95),
      clock: limit(o.clock, 0.5, 2),
      decay: limit(o.decay, 0.1, 3),
      depth: Math.round(limit(o.depth, 2, 12)),
      oversample: Math.round(limit(o.oversample, 1, 32)),
      cutoff: limit(o.cutoff, 300, 16000),
      shape: limit(o.shape, 0, 1),
      removeRank: Math.round(limit(o.removeRank, 0, SIZE / 2 + 1)),
      phase: limit(o.phase, -Math.PI, Math.PI),
    }
    this.spectrum.edit(this.options.removeRank, this.options.phase)
    this.preview.edit(this.options.removeRank, this.options.phase)
    if (this.mode === 'fourier' || this.mode === 'retro' || this.mode === 'bit') this.updateSynth()
  }
  get duration() {
    return this.anchor.duration
  }
  get rate() {
    return this.anchor.rate
  }
  get loop() {
    return this.anchor.loop
  }
  get time() {
    return this.active ? positionAt(this.context.currentTime, this.anchor) : this.anchor.position
  }
  get playing() {
    return this.active && this.time < this.duration
  }
  get message() {
    const m = this.mode
    return m === 'morse' || m === 'pulse' || m === 'hybrid'
      ? message(m, this.time, this.radio, this.events)
      : ''
  }
  get packets() {
    return this.events.length
  }
  components(t: number, count: number) {
    const b = this.buffer
    return this.spectrum.components(
      b.getChannelData(0),
      b.sampleRate,
      t,
      count,
      b.numberOfChannels > 1 ? b.getChannelData(1) : undefined,
    )
  }
  async play() {
    if (!this.buffer) throw new Error('No recording loaded')
    const id = ++this.playbackID
    await this.context.resume()
    if (id !== this.playbackID || this.playing) return
    const next = this.time >= this.duration ? 0 : this.time
    this.active = true
    this.schedule(next)
  }
  pause() {
    this.playbackID++
    if (!this.active) return
    const t = this.time
    this.active = false
    this.schedule(t)
  }
  seek(seconds: number) {
    const t = limit(seconds, 0, this.duration)
    if (this.loop && (t < this.loop[0] || t >= this.loop[1])) {
      this.anchor.loop = null
      this.loopEnvelope = undefined
    }
    if (t >= this.duration || !this.playing) this.active = false
    this.schedule(t)
  }
  setRate(n: number) {
    const t = this.time
    this.anchor.rate = limit(n, 0.25, 3)
    this.schedule(t)
  }
  setLoop(bounds: Loop) {
    let t = this.time
    this.active = this.playing
    const start = bounds ? limit(bounds[0], 0, this.duration) : 0
    const end = bounds ? limit(bounds[1], 0, this.duration) : 0
    this.anchor.loop = end - start >= 0.1 ? [start, end] : null
    if (this.loop && (t < start || t >= end)) t = start
    this.loopEnvelope = undefined
    this.schedule(t)
  }
  setVolume(volume: number) {
    this.volume = limit(volume, 0, 1)
    smooth(this.output.gain, this.muted ? 0 : this.volume, this.context.currentTime)
  }
  setMuted(muted: boolean) {
    this.muted = muted
    this.setVolume(this.volume)
  }
  setSpatial(enabled: boolean) {
    this.spatial = enabled
    this.applyMix()
  }
  level(name: string) {
    return this.strips.get(name)?.meter() ?? 0
  }
  setChannel(name: string, patch: Partial<Channel>) {
    if (!Object.hasOwn(this.mix, name)) return
    const c = { ...this.mix[name], ...patch }
    c.volume = limit(c.volume, 0, 1.5)
    c.pan = limit(c.pan, -1, 1)
    this.mix[name] = c
    this.applyMix()
  }
  resetMix() {
    for (const name of Object.keys(this.mix)) this.mix[name] = defaults()
    this.applyMix()
  }
  private strip(name: string) {
    if (!this.strips.has(name))
      this.strips.set(
        name,
        new Strip(this.context, (carriers.includes(name) ? this.buses.synthesis : this.buses.stems).input),
      )
    return this.strips.get(name)!
  }
  private applyMix() {
    for (const group of [carriers, Object.keys(this.score?.stems ?? {})]) {
      const anySolo = group.some((name) => this.mix[name]?.solo)
      for (const name of group) {
        const c = this.mix[name]
        if (c) this.strips.get(name)?.apply(c, !c.mute && (!anySolo || c.solo), this.spatial)
      }
    }
  }
  setRadio(patch: Partial<Radio>) {
    const r = { ...this.radio, ...patch }
    this.radio = {
      interference: limit(r.interference ?? 0, 0, 1),
      text:
        r.text
          ?.trim()
          .toUpperCase()
          .replace(/[^A-Z0-9 ]/g, '')
          .slice(0, 40)
          .trim() || beacon,
      tune: limit(r.tune, 250, 1200),
      unit: limit(r.unit, 0.04, 0.2),
      noise: limit(r.noise, 0, 1),
      offset: limit(r.offset, -250, 250),
    }
    if (this.mode === 'morse' || this.mode === 'pulse' || this.mode === 'hybrid') this.updateSynth()
  }
  setVoice(instrument: string, register: number) {
    this.synthInstrument = instrument
    this.synthRegister = Math.round(limit(register, -1, 3))
    if (this.mode === 'synth') this.updateSynth()
  }
  setBand(patch: Partial<Band>) {
    const b = { ...this.band, ...patch },
      nyquist = this.buffer.sampleRate / 2
    const low = limit(b.low, 0, nyquist)
    this.band = { low, high: limit(b.high, low, nyquist), threshold: limit(b.threshold, 0, 1) }
    this.spectrum.configure(this.buffer.sampleRate, this.band)
    this.preview.configure(this.buffer.sampleRate, this.band)
    if (this.mode === 'fourier') this.updateSynth()
  }
  trace(t: number, count: number, solo: number) {
    const b = this.buffer,
      left = b.getChannelData(0),
      right = b.numberOfChannels > 1 ? b.getChannelData(1) : left
    const start = Math.floor(t * b.sampleRate),
      length = Math.max(16, Math.floor((0.028 * b.sampleRate) / this.timeZoom))
    const dry = new Float32Array(length),
      wet = new Float32Array(length)
    let error = 0
    for (let j = 0; j < length; j++) {
      const i = start + j
      dry[j] = ((left[i] ?? 0) + (right[i] ?? 0)) * 0.5
      wet[j] = this.preview.sample(left, i, count, solo, right)
      error += (wet[j] - dry[j]) ** 2
    }
    return { dry, wet, error: Math.sqrt(error / length) }
  }
  setFourier(n: number, soloRank = 0) {
    this.count = Math.round(limit(n, 1, SIZE / 2 + 1))
    this.solo = Math.round(limit(soloRank, 0, this.count))
    if (this.mode === 'fourier') this.updateSynth()
  }
  private updateSynth() {
    if (!this.playing) return
    const when = this.context.currentTime + 0.012
    this.command({ ...this.anchor, position: positionAt(when, this.anchor), when })
  }

  async prepareMode(next: Mode) {
    const track = this.loading.signal
    if (next === 'stems') {
      if (!Object.keys(this.score.stems ?? {}).length) throw new Error('No stems available')
      if (!this.pendingStems) {
        const signal = this.loading.signal
        this.pendingStems = this.loadStems(signal).finally(() => {
          if (!signal.aborted) this.pendingStems = undefined
        })
      }
      await this.pendingStems
    } else if (next !== 'master') {
      if (!this.context.audioWorklet) throw new Error('AudioWorklet requires HTTPS or localhost')
      this.module ??= this.context.audioWorklet.addModule(synthURL).catch((error) => {
        this.module = undefined
        throw error
      })
      await this.module
      if (track.aborted) return
      if (!this.worklet) this.createSynth()
      if ((next === 'fourier' || next === 'bit') && !this.sentSamples) {
        const b = this.buffer
        const left = b.getChannelData(0),
          right = b.numberOfChannels > 1 ? b.getChannelData(1) : left
        const samples = new Float32Array(b.length)
        for (let i = 0; i < samples.length; i++) samples[i] = 0.5 * (left[i] + right[i])
        this.worklet!.port.postMessage({ type: 'samples', samples, rate: b.sampleRate }, [samples.buffer])
        this.sentSamples = true
      }
    }
  }
  async setMode(next: Mode) {
    const revision = ++this.revision
    if (next === this.mode) return
    await this.prepareMode(next)
    if (revision !== this.revision) return
    this.status = silentReport()
    const now = this.context.currentTime
    const at = this.playing ? positionAt(now + 0.012, this.anchor) : this.time
    const previous = this.mode
    this.mode = next
    this.schedule(at, now, previous)
  }

  private async loadStems(signal: AbortSignal) {
    const queue = Object.entries(this.score.stems ?? {})
    // Limit peak memory while keeping the first disassembly responsive.
    const decode = async () => {
      while (queue.length) {
        const [name, file] = queue.shift()!
        if (this.stems.has(name)) continue
        const response = await fetch(this.base + file, { signal })
        if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + name)
        // Bound the six simultaneous stereo strips without resampling the master.
        const rate = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ? 16000 : 24000
        const b = await new OfflineAudioContext(2, 1, rate).decodeAudioData(await response.arrayBuffer())
        signal.throwIfAborted()
        if (Math.abs(b.duration - this.duration) > 0.1) throw new Error('Stem duration mismatch: ' + name)
        this.stems.set(name, b)
        this.strip(name)
      }
    }
    await Promise.all([decode(), decode()])
    this.applyMix()
  }
  private createSynth() {
    const node = new AudioWorkletNode(this.context, 'rhapsody-synth', {
      numberOfInputs: 0,
      numberOfOutputs: 6,
      outputChannelCount: [1, 1, 1, 1, 1, 1],
    })
    this.sendPlan(node)
    const bytes = packetize(this.score)
    this.events = decode(bytes)
    node.port.postMessage({ type: 'events', bytes }, [bytes.buffer])
    carriers.forEach((key, i) => node.connect(this.strip(key).input, i))
    node.connect(this.buses.synthesis.input, 3)
    node.connect(this.buses.spectral.input, 4)
    node.connect(this.buses.bit.input, 5)
    node.port.onmessage = ({ data }) => {
      if (node === this.worklet && data.mode === this.mode) this.status = data
    }
    this.worklet = node
    this.applyMix()
  }
  private command(anchor: Anchor, equalPower = false) {
    const mode = this.active && this.mode !== 'stems' && this.mode !== 'master' ? this.mode : 'off'
    const cmd: Command = {
      ...anchor,
      mode,
      equalPower,
      count: this.count,
      solo: this.solo,
      radio: this.radio,
      band: this.band,
      instrument: this.synthInstrument,
      register: this.synthRegister,
      options: this.options,
    }
    this.worklet?.port.postMessage(cmd)
  }

  private schedule(position: number, now = this.context.currentTime, previous?: Mode) {
    const when = now + 0.012
    // Crossfade independent instruments at equal power. The master, stems and
    // transformed mix are correlated, so their gains must sum to one instead.
    const switching = !!previous && this.active && position < this.duration
    const usePower = switching && derived(previous!) !== derived(this.mode)
    const release = switching ? when : now
    const stop = switching ? when + fadeTime : when
    for (const { source, gain, envelope } of this.voices) {
      const g = gain.gain
      g.cancelScheduledValues(now)
      fade(g, g.value, 0, release, usePower)
      source.stop(stop)
      envelope?.stop(stop)
    }
    this.voices = []
    this.anchor = { ...this.anchor, position, when }
    const enteringRecording = switching && recorded(this.mode)
    this.command(
      enteringRecording ? { ...this.anchor, when: stop } : this.anchor,
      usePower && (enteringRecording || recorded(previous!)),
    )
    if (!this.active || position >= this.duration) return
    if (this.mode === 'master') this.start(this.buffer, this.buses.master.input, usePower)
    if (this.mode === 'stems')
      for (const [key, b] of this.stems) this.start(b, this.strip(key).input, usePower)
  }

  private start(buffer: AudioBuffer, output: AudioNode, power: boolean) {
    const { position, when, rate, loop } = this.anchor
    const ctx = this.context
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const gain = ctx.createGain()
    gain.gain.value = 0
    fade(gain.gain, 0, 1, when, power)
    const voice: Voice = { source, gain }
    if (loop) {
      source.loop = true
      source.loopStart = loop[0]
      source.loopEnd = loop[1]
      // A separate looping gain envelope suppresses discontinuities at arbitrary loop cuts.
      const length = loop[1] - loop[0]
      if (!this.loopEnvelope) {
        const hz = 8000
        this.loopEnvelope = ctx.createBuffer(1, Math.round(length * hz), hz)
        const data = this.loopEnvelope.getChannelData(0)
        data.fill(1)
        for (let i = 0; i < 48; i++) data[i] = data[data.length - 1 - i] = i / 48
      }
      const env = (voice.envelope = ctx.createBufferSource())
      env.buffer = this.loopEnvelope
      env.loop = true
      const ratio = env.buffer.duration / length
      env.playbackRate.value = rate * ratio
      const edge = ctx.createGain()
      edge.gain.value = 0
      env.connect(edge.gain)
      env.start(when, (position - loop[0]) * ratio)
      source.connect(edge).connect(gain)
    } else {
      const end = when + (buffer.duration - position) / rate
      if (end - when > 2 * fadeTime) {
        gain.gain.setValueAtTime(1, end - fadeTime)
        gain.gain.linearRampToValueAtTime(0, end)
      }
      source.connect(gain)
    }
    gain.connect(output)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      voice.envelope?.disconnect()
    }
    source.start(when, position)
    this.voices.push(voice)
  }

  private releaseTrack() {
    this.revision++
    this.loading.abort()
    this.loading = new AbortController()
    this.pendingStems = undefined
    this.stems.clear()
    this.plan = undefined
    this.status = silentReport()
    this.worklet?.port.postMessage({ type: 'close' })
    this.worklet?.disconnect()
    this.worklet = undefined
    this.events = []
    this.sentSamples = false
    this.loopEnvelope = undefined
    for (const strip of this.strips.values()) strip.disconnect()
    this.strips.clear()
  }
  dispose() {
    this.pause()
    this.releaseTrack()
    document.removeEventListener('visibilitychange', this.recover)
    document.removeEventListener('pointerdown', this.recover)
    this.context.removeEventListener('statechange', this.recover)
    this.context.removeEventListener('sinkchange', this.recover)
    void this.context.close()
  }
}
