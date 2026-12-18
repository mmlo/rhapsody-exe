import type { Transport } from '../audio/transport'
import type { Score } from '../types'
import { arrange, setup, parts, guide, excerpt, modes, isPlanned, type Edits, type Packet } from './score'
import { realityDefaults } from '../audio/realities'
import { receiveFrame } from '../audio/protocol'
import type { Mode } from '../audio/clock'

export const names = [
  ['Original', 'Original'],
  ['Disassembly', 'Desmontagem'],
  ['Artificial orchestra', 'Orquestra artificial'],
  ['Impossible machine', 'Máquina impossível'],
  ['Transmission 1975', 'Transmissão 1975'],
  ['Pure mathematics', 'Matemática pura'],
  ['Retro computer', 'Computador retrô'],
  ['Music box', 'Caixa de música'],
  ['One bit', 'Um bit'],
  ['Internet orchestra', 'Orquestra da internet'],
]
export const sources = [
  ['Original mix', 'Mix original'],
  ['Individual tracks', 'Pistas individuais'],
  ['Notes synthesized by code', 'Notas sintetizadas por código'],
  ['Mechanical contacts', 'Contatos mecânicos'],
  ['Keyed oscillators', 'Osciladores pulsados'],
  ['Spectrum of the mix', 'Espectro da mixagem'],
  ['Programmable chip', 'Chip programável'],
  ['Pins and resonators', 'Pinos e ressonadores'],
  ['Bits from the mix', 'Bits da mixagem'],
  ['Delivered packets', 'Pacotes recebidos'],
]
export const broadcast = 'ONE SONG TEN WORLDS'

export const budgets = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1025]
export function origin(index: number) {
  return [
    'ORIGINAL_RECORDING',
    'SEPARATED_RECORDING',
    'NOTE_SYNTHESIS',
    'PHYSICAL_MODEL_SYNTHESIS',
    'OSCILLATOR_SYNTHESIS',
    'SPECTRAL_RECONSTRUCTION',
    'OSCILLATOR_SYNTHESIS',
    'PHYSICAL_MODEL_SYNTHESIS',
    'BITSTREAM_RECONSTRUCTION',
    'EVENT_DRIVEN_SYNTHESIS',
  ][index]
}
export class RealityManager {
  id = 0
  pending = -1
  revision = 0
  pt = false
  active = false
  guided = false
  intro = false
  phase = -1
  error = ''
  history: (() => void)[] = []
  after?: () => void
  start = 0
  entered = 0
  prompt = ''
  notice = ''
  follow = false
  blocked = ''
  selected = -1
  chosenLayer = 'vocals'
  rate = 1
  compare = -1
  audition = false
  count = 1
  solo = 0
  auto = true
  timer = -1
  nextCue = -1
  introAt = 0
  comparison = 0
  edits = setup()
  plan: ReturnType<typeof arrange>
  cues: number[][]
  lead?: Packet
  proof: ReturnType<Transport['proof']> | undefined
  bitScale = 1
  gain = 1
  quality = -1
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  stage = { fps: 0, frames: 0, quality: 1, gl: false, calls: 0, geometries: 0 }
  lastAuto = -1
  transition = 0
  strength = 1
  message = ''
  received?: ReturnType<typeof receiveFrame>
  receiverKey = ''
  publicDemo: boolean
  private listener = () => {}
  constructor(
    public a: Transport,
    public s: Score,
  ) {
    this.publicDemo = !!s.stems && !s.sections
    this.plan = arrange(s, 0)
    this.cues = guide(s)
    this.start = excerpt(s)
  }
  l(en: string, pt: string) {
    return this.pt ? pt : en
  }
  listen(cb: () => void) {
    this.listener = cb
  }
  get hasLayers() {
    return !!Object.keys(this.s.stems ?? {}).length
  }
  get hero() {
    return this.plan.rows.find((n) => n.id === this.selected) ?? this.lead
  }
  get elapsed() {
    return Math.max(0, this.a.time - this.entered)
  }
  get progress() {
    return this.intro ? this.a.time - this.introAt : this.a.time
  }
  get finale() {
    return !this.intro && this.guided && this.id === 0 && this.a.time >= this.cues.at(-1)![0]
  }
  get done() {
    return this.active && !this.intro && this.a.time >= this.a.duration
  }
  get generated() {
    return isPlanned(this.id) || this.id === 4
  }
  get isolated() {
    const p = this.proof
    return (
      this.generated &&
      !!p &&
      this.pending < 0 &&
      this.compare < 0 &&
      p.master + p.stems + p.spectral + p.bit < 1e-5 &&
      this.a.mode !== 'master' &&
      this.a.mode !== 'stems'
    )
  }
  get upcoming() {
    return this.plan.rows.find((v) => !v.disabled && v.time >= this.a.time + 0.65) ?? this.plan.heard.at(-1)
  }
  notify() {
    this.listener()
  }
  async begin(guided: boolean, id = 0) {
    const a = this.a
    this.active = true
    this.guided = guided
    this.intro = guided && a.duration >= 31
    this.phase = -1
    this.nextCue = -1
    this.error = ''
    this.introAt = this.intro ? this.start : 0
    this.compare = -1
    a.setLoop(null)
    a.setRate(1)
    a.setRecordedMuted(false)
    a.seek(guided ? this.introAt : Math.min(a.duration - 0.01, a.time >= a.duration ? 0 : a.time))
    const resumed = a.context.resume()
    this.notify()
    if (this.hasLayers && guided) void a.prepareMode('stems').catch(() => {})
    void a.prepareMode('synth').catch(() => {})
    await resumed
    await this.switchTo(guided ? 0 : id, true)
    if (!this.active) return
    await a.play()
    this.timer = window.setInterval(() => this.tick(), 70)
    this.tick()
  }
  skip() {
    this.intro = false
    this.nextCue = -1
    this.phase = -1
    this.a.seek(0)
    this.a.resetMix()
    this.tick()
    void this.a.play()
  }
  stopGuide() {
    this.guided = false
    this.intro = false
    this.phase = -1
    this.nextCue = -1
  }
  seek(t: number) {
    if (this.intro) this.stopGuide()
    this.a.seek(t)
    this.entered = Math.min(this.entered, t)
    this.nextCue = -1
    this.tick()
  }
  resumeGuide() {
    this.guided = true
    this.nextCue = -1
    this.reset(false)
    this.tick()
  }
  async switchTo(id: number, automatic = false) {
    if (!automatic) this.stopGuide()
    const a = this.a,
      token = ++this.revision
    this.compare = -1
    this.pending = id
    this.error = ''
    this.notify()
    const waitForLayers = this.intro && id === 1 && a.proof().stemCount < 6 && a.playing
    try {
      const mode: Mode = id === 1 && !this.hasLayers ? 'synth' : modes[id]
      if (waitForLayers) a.pause()
      await a.prepareMode(mode)
      if (token !== this.revision || !this.active) return
      this.id = id
      this.entered = a.time
      this.transition = performance.now()
      this.reset(false)
      if (id === 3 && this.guided) {
        const hero =
          this.plan.heard.find(
            (v) => v.time >= a.time + 1.65 && v.time < a.time + 2.95 && v.instrument === 'piano',
          ) ?? this.plan.heard.find((v) => v.time >= a.time + 1.65)
        if (hero) {
          this.selected = hero.id
          this.lead = hero
          this.follow = true
        }
      }
      await a.setMode(mode)
      if (token !== this.revision) return
      if (waitForLayers && this.intro) await a.play()
      this.pending = -1
      this.tick()
    } catch (e) {
      if (token !== this.revision) return
      this.pending = -1
      this.stopGuide()
      this.id = 0
      this.error =
        this.l('Unavailable. Original restored. ', 'Indisponível. Original restaurado. ') + String(e)
      await a.setMode('master')
      if (waitForLayers) await a.play()
      this.notify()
    }
  }
  select(id: number) {
    return this.switchTo((id + 10) % 10)
  }
  async hold(on: boolean) {
    if (on && (this.id === 0 || this.pending >= 0 || this.compare >= 0)) return
    if (!on && this.compare < 0) return
    if (on) {
      this.compare = this.id
      this.a.setRecordedMuted(false)
      this.transition = performance.now()
      await this.a.setMode('master')
    } else {
      this.compare = -1
      this.transition = performance.now()
      await this.a.setMode(
        this.id === 1 && !this.hasLayers ? 'synth' : this.id === 4 ? this.radioMode : modes[this.id],
      )
      if (this.audition) this.a.setRecordedMuted(true)
    }
    this.notify()
  }
  radioMode: 'hybrid' | 'morse' | 'pulse' = 'hybrid'
  async radio(mode: typeof this.radioMode) {
    this.radioMode = mode
    await this.a.setMode(mode)
    this.notify()
  }
  replan() {
    this.plan = arrange(this.s, this.id, this.edits)
    const remembered = this.plan.rows.find((n) => n.id === this.selected)
    this.lead = remembered ?? this.upcoming
    this.a.setPlan(isPlanned(this.id) || (!this.hasLayers && this.id === 1) ? this.plan.heard : undefined)
  }
  reset(announce = true) {
    const a = this.a
    this.history = []
    this.after = undefined
    this.edits = setup()
    this.selected = -1
    this.follow = false
    this.audition = false
    this.notice = announce ? this.l('Restored.', 'Tudo restaurado.') : ''
    this.auto = !announce
    this.lastAuto = -1
    this.entered = a.time
    this.message = ''
    if (a.rate !== 1) a.setRate(1)
    a.resetMix()
    a.setRecordedMuted(false)
    a.setVoice('all', -1)
    a.setRealityOptions(realityDefaults)
    a.setBand({ low: 0, high: a.buffer.sampleRate / 2, threshold: 0 })
    this.count = this.id === 5 && !announce ? 1 : 1025
    this.solo = 0
    a.setFourier(this.count, 0)
    this.radioMode = 'hybrid'
    a.setRadio({
      tune: this.id === 4 && !announce ? 1100 : 600,
      unit: 0.08,
      text: broadcast,
      offset: 0,
      noise: this.id === 4 && !announce ? 0.62 : 0.015,
      interference: 0,
    })
    if (announce && this.id === 4) void this.radio('hybrid')
    this.replan()
    this.notify()
  }
  setBudget(n: number, solo = 0) {
    this.count = n
    this.solo = solo
    this.a.setFourier(n, solo)
  }
  tune(tune: number, manual = true) {
    if (manual) this.auto = false
    const strength = Math.max(0, 1 - Math.abs(tune - 600) / 380)
    this.a.setRadio({ tune, noise: 0.012 + 0.55 * (1 - strength) })
    for (const [i, k] of ['A', 'B', 'C'].entries())
      this.a.setChannel(k, { volume: i === 0 ? 1 : Math.max(0, Math.min(1, (strength - i * 0.23) * 2.1)) })
  }
  muteRecorded(on: boolean) {
    this.audition = on
    this.a.setRecordedMuted(on)
    this.notify()
  }
  edit(patch: Partial<Edits>, notice = '') {
    this.edits = { ...this.edits, ...patch }
    this.replan()
    this.notice = notice
    this.notify()
  }
  capture() {
    const { a, edits, count, solo } = this,
      options = { ...a.options },
      radio = { ...a.radio },
      band = { ...a.band },
      mix = structuredClone(a.mix),
      muted = this.audition,
      selected = this.selected,
      rate = a.rate
    const mode = this.radioMode
    return () => {
      if (this.id === 4 && mode !== this.radioMode) void this.radio(mode)
      this.selected = selected
      this.edit(edits)
      a.setRealityOptions(options)
      a.setRadio(radio)
      a.setBand(band)
      this.setBudget(count, solo)
      this.muteRecorded(muted)
      a.setRate(rate)
      for (const [k, v] of Object.entries(mix)) a.setChannel(k, v)
    }
  }
  compareEdit() {
    if (this.after) {
      this.after()
      this.after = undefined
      this.notice = this.l('After the change', 'Depois da mudança')
    } else if (this.history.length) {
      this.after = this.capture()
      this.history.at(-1)!()
      this.notice = this.l('Before the change', 'Antes da mudança')
    }
    this.notify()
  }
  snapshot() {
    this.after = undefined
    this.history.push(this.capture())
    if (this.history.length > 20) this.history.shift()
    this.auto = false
    this.stopGuide()
  }
  undo() {
    this.after = undefined
    this.history.pop()?.()
    this.notice = this.l('Last change undone.', 'Última alteração desfeita.')
    this.notify()
  }
  focusEvent(event?: Packet) {
    if (!event) return
    this.selected = event.id
    this.lead = event
    if (event.time < this.a.time + 0.35 || event.time > this.a.time + 4)
      this.a.seek(Math.max(0, event.time - 1.35))
    this.notify()
  }
  remove() {
    const v = this.selected >= 0 && !this.hero?.disabled ? this.hero : this.upcoming
    if (!v) return
    this.snapshot()
    this.focusEvent(v)
    this.edit(
      { disabled: [...this.edits.disabled, v.id] },
      this.l('Removed event', 'Evento removido') + ' #' + v.id + ' · ' + v.time.toFixed(3) + ' s',
    )
  }
  tick() {
    if (!this.active) return
    const a = this.a,
      t = a.time
    this.proof = a.proof()
    if (this.intro) {
      const x = t - this.introAt
      if (x >= 30) {
        this.skip()
        return
      }
      const phase = x < 5 ? 0 : x < 12 ? 1 : x < 20 ? 2 : x < 26 ? 3 : 4
      if (phase !== this.phase) {
        this.phase = phase
        if (phase === 2) {
          this.a.resetMix()
          this.notice = ''
        }
        if (phase !== 2) void this.switchTo([0, this.hasLayers ? 1 : 0, 1, 2, 3][phase], true)
      }
    } else if (this.guided) {
      const cue = this.cues.findLastIndex((v) => t >= v[0])
      if (cue !== this.nextCue) {
        this.nextCue = cue
        const target = this.cues[cue]?.[1] ?? 0
        if (this.id !== target || this.pending >= 0) void this.switchTo(target, true)
      }
    }
    if (this.pending < 0 && this.compare < 0) {
      const x = this.elapsed
      if (this.id === 1 && this.hasLayers && this.auto && this.phase !== 2) {
        const order = ['drums', 'bass', 'guitar', 'piano', 'other']
        const age = this.intro ? t - this.introAt - 5 : x
        const step = this.intro
          ? age < 1
            ? 0
            : age < 3.6
              ? 5
              : age < 5
                ? 3
                : 0
          : Math.max(0, Math.min(5, Math.floor(Math.min(age, 13 - age))))
        if (step !== this.lastAuto) {
          this.lastAuto = step
          for (const [i, name] of order.entries()) a.setChannel(name, { mute: i < step })
          this.notice =
            step === 0
              ? this.l('All six layers', 'As seis camadas')
              : step === 5
                ? this.l('Only the voice remains', 'Só a voz permanece')
                : this.l('Muted: ', 'Sem ') +
                  order
                    .slice(0, step)
                    .map((k) =>
                      this.pt ? ['bateria', 'baixo', 'guitarra', 'piano', 'outros'][order.indexOf(k)] : k,
                    )
                    .join(' · ')
        }
      }
      if (this.id === 4) {
        if (this.auto) {
          const step = Math.floor(Math.min(1, x / 5) * 24)
          if (this.lastAuto !== step) {
            this.lastAuto = step
            this.tune(1100 - (500 * step) / 24, false)
          }
        }
        this.strength = Math.max(0, 1 - Math.abs(a.radio.tune - 600) / 380)
        const key = JSON.stringify(a.radio)
        if (key !== this.receiverKey) {
          this.received = receiveFrame(a.radio)
          this.receiverKey = key
        }
        this.message =
          this.radioMode !== 'pulse' && this.strength > 0.75
            ? (this.received?.text ?? '').slice(0, Math.max(0, Math.floor((x - 3) * 3)))
            : ''
      }
      if (this.id === 5 && this.auto) {
        const n = budgets[Math.min(budgets.length - 1, Math.floor(x / 1.2))]
        if (this.count !== n) this.setBudget(n)
      }
      if (this.guided && this.follow && this.lead && this.lead.time < t - 0.8) {
        this.follow = false
        this.selected = -1
      }
      if (this.selected < 0 && (!this.lead || this.lead.time < t - 0.35 || this.lead.time > t + 3))
        this.lead = this.upcoming
    }
    this.notify()
  }
  async dispose() {
    this.active = false
    this.revision++
    clearInterval(this.timer)
    this.stopGuide()
    this.compare = -1
    this.a.pause()
    this.a.resetMix()
    this.a.setRecordedMuted(false)
    this.a.setPlan(undefined)
    this.a.setRealityOptions(realityDefaults)
    this.a.setFourier(12, 0)
    this.a.setRate(1)
    this.a.setRadio({ noise: 0.05, tune: 600, interference: 0.02, offset: 0, unit: 0.08 })
    this.a.setBand({ low: 0, high: this.a.buffer.sampleRate / 2, threshold: 0 })
    await this.a.setMode('master')
  }
}
