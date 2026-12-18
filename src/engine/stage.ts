import { WebGLRenderer } from 'three'
import type { Transport } from '../audio/transport'
import type { Frame, Score, NoteEvent } from '../types'
import { chapterAt, defaults } from './options'
import { createHall } from '../scenes/halls'
import { createCosmos } from '../scenes/cosmos'
import { crossing, bridge } from '../scenes/transition'
import { signal } from '../scenes/signal'

import { createStudio } from '../studio'
import { query, instruments } from './timeline'
export class Stage {
  studio = false
  focus = 'auto'
  register = -1
  target = ''
  private rig?: ReturnType<typeof createStudio>
  x = 0
  y = 0
  zoom = 1
  follow = false
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  quality = -1
  auto = innerWidth < 750 ? 1 : 2
  opts = { ...defaults }
  count = 12
  solo = 0
  stats = {
    geometries: 0,
    textures: 0,
    scale: 1,
    webgl2: false,
    fps: 0,
    ms: 0,
    renderer: 'Canvas 2D',
    width: 0,
    height: 0,
    calls: 0,
    triangles: 0,
    particles: 0,
    quality: 0,
  }
  metrics: Record<string, number> = {}
  trace: number[] = []
  times: number[] = []
  private renderer?: WebGLRenderer
  private cosmos?: ReturnType<typeof createCosmos>
  private halls: Partial<Record<2 | 3, ReturnType<typeof createHall>>> = {}
  private last = 0
  private frames = 0
  private id = 0
  private warming = new Set<number>()
  private lastT = -1
  private lastKey = ''
  particle = -1
  onPick?: (id: number) => void
  private tap?: { x: number; y: number }
  private pointers = new Map<number, { x: number; y: number }>()
  private ctx: CanvasRenderingContext2D
  private secondary?: CanvasRenderingContext2D
  private lost = false
  chapter = 0
  constructor(
    public canvas: HTMLCanvasElement,
    private overlay: HTMLCanvasElement,
    public audio: Transport,
    public score: Score,
  ) {
    this.ctx = overlay.getContext('2d')!
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    })
    if (gl) {
      this.renderer = new WebGLRenderer({ canvas, context: gl, alpha: false })
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        this.lost = true
        this.lastKey = ''
      })
      canvas.addEventListener('webglcontextrestored', () => {
        this.lost = false
        this.lastKey = ''
      })
    }
    overlay.onpointerdown = (e) => {
      this.tap = this.pointers.size === 0 && this.onPick ? { x: e.clientX, y: e.clientY } : undefined
      overlay.setPointerCapture(e.pointerId)
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    overlay.onpointermove = (e) => {
      const p = this.pointers.get(e.pointerId)
      if (!p) return
      if (this.tap && Math.hypot(this.tap.x - e.clientX, this.tap.y - e.clientY) > 5) this.tap = undefined
      const other = [...this.pointers.values()].find((v) => v !== p)
      if (other)
        this.dolly(
          Math.hypot(other.x - e.clientX, other.y - e.clientY) /
            Math.max(1, Math.hypot(other.x - p.x, other.y - p.y)),
        )
      else {
        this.x = Math.max(-1, Math.min(1, this.x + ((e.clientX - p.x) * 2) / overlay.clientWidth))
        this.y = Math.max(-1, Math.min(1, this.y + ((e.clientY - p.y) * 2) / overlay.clientHeight))
      }
      p.x = e.clientX
      p.y = e.clientY
    }
    overlay.onpointerup = (e) => {
      if (!this.tap || !this.onPick || !this.renderer || !this.cosmos || !this.canPick) return
      this.tap = undefined
      const box = overlay.getBoundingClientRect()
      const id = this.cosmos.probe.pick(
        this.renderer,
        this.cosmos.camera,
        (e.clientX - box.left) / box.width,
        (e.clientY - box.top) / box.height,
      )
      this.onPick(id)
    }
    overlay.onlostpointercapture = (e) => this.pointers.delete(e.pointerId)
    overlay.onwheel = (e) => {
      e.preventDefault()
      this.dolly(Math.exp(-e.deltaY * 0.001))
    }
    this.id = requestAnimationFrame(this.draw)
  }
  get canPick() {
    return (
      !this.studio && this.chapter === 4 && this.stats.renderer === 'WebGL2' && this.metrics.transition !== 5
    )
  }
  markParticle(id: number) {
    this.particle = id
    this.cosmos?.probe.select(id)
    this.lastKey = ''
  }
  projectNote(n: NoteEvent) {
    if (this.studio || this.stats.renderer !== 'WebGL2') return
    if (this.chapter === 4 && this.cosmos) {
      const p = this.cosmos.anchor(n.instrument)?.project(this.cosmos.camera)
      if (p && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1)
        return [50 + 50 * p.x, 50 - 50 * p.y]
      return
    }
    if (this.chapter !== 2 && this.chapter !== 3) return
    if (this.chapter === 3 && n.instrument !== 'vocals') return
    const hall = this.halls[this.chapter]
    if (!hall) return
    const p = hall.anchor(n.midi, n.register)?.project(hall.camera)
    if (p && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1)
      return [50 + 50 * p.x, 50 - 50 * p.y]
  }
  dolly(factor: number) {
    this.zoom = Math.max(0.5, Math.min(3, this.zoom * factor))
  }
  reset() {
    this.x = this.y = 0
    this.zoom = 1
    this.follow = false
  }
  dispose() {
    cancelAnimationFrame(this.id)
    this.rig?.dispose()
    this.cosmos?.dispose()
    Object.values(this.halls).forEach((h) => h.dispose())
    this.renderer?.dispose()
  }
  private draw = (now: number) => {
    this.id = requestAnimationFrame(this.draw)
    const { audio: a, score: s, overlay, ctx: c, renderer: r } = this,
      t = a.time,
      ch = chapterAt(t, s.starts)
    const w = overlay.clientWidth,
      h = overlay.clientHeight
    if (w === 0 || h === 0 || document.hidden) return
    const local = t - s.starts[ch],
      duration = (s.starts[ch + 1] ?? s.duration) - s.starts[ch]
    const key = [
      w,
      h,
      this.studio,
      this.focus,
      this.register,
      this.target,
      a.inspected,
      a.timeZoom,
      JSON.stringify(a.band),
      this.quality,
      this.auto,
      this.x,
      this.y,
      this.zoom,
      this.follow,
      this.count,
      this.solo,
      this.reduced,
      JSON.stringify(this.opts),
    ].join()
    if (t === this.lastT && key === this.lastKey) {
      if (!a.playing) this.last = 0
      return
    }
    if (t > this.lastT && t - this.lastT < 0.4 && a.playing) {
      for (const event of s.onsets)
        if (event > this.lastT && event <= t) {
          this.trace.push(1000 * (t - event))
          if (this.trace.length > 2400) this.trace.shift()
        }
    }
    this.lastT = t
    this.lastKey = key
    if (!this.last) {
      this.last = now
      this.frames = 0
    } else if (++this.frames > 0 && now - this.last > 1300) {
      const ms = (now - this.last) / this.frames
      this.stats.ms = +ms.toFixed(2)
      this.stats.fps = +(1000 / ms).toFixed(1)
      if (this.quality === -1 && ch < 6) {
        if (ms > 37 && this.auto > 0) this.auto--
        if (ms < 18 && this.auto < 2 && ch >= 2) this.auto++
      }
      this.last = now
      this.frames = 0
      this.times.push(this.stats.fps)
      if (this.times.length > 512) this.times.shift()
    }
    const q = this.quality < 0 ? this.auto : Math.min(3, this.quality)
    const scale = Math.min(
      q === 3 ? 2 : devicePixelRatio,
      [0.65, 1, 1.5, 2][q],
      Math.sqrt([440000, 1150000, 2300000, 5200000][q] / (w * h)),
    )
    const W = Math.max(1, Math.round(w * scale)),
      H = Math.max(1, Math.round(h * scale))
    const index = Math.min(s.rms.length - 1, Math.floor(s.fps * t))
    const pulse = Math.exp(-7 * (t - (s.onsets.findLast((v) => v <= t) ?? -5)))
    const f: Frame = {
      opts: this.opts,
      target: this.target,
      register: this.register,
      t,
      local,
      progress: local / duration,
      score: s,
      index,
      rms: s.rms[index],
      bass: s.bass[index],
      mid: s.mid[index],
      high: s.high[index],
      flux: s.flux[index],
      pitch: s.pitch[index],
      chroma: s.chroma[index],
      width: s.width[index],
      pulse,
      aspect: w / h,
      motion: this.reduced ? 0 : 1,
      x: this.x,
      y: this.y,
      zoom: this.zoom,
      follow: this.follow,
      quality: q,
    }
    // Warm the next hall in advance so first contact uses an already-linked program.
    if (
      r &&
      !this.studio &&
      !this.lost &&
      this.quality !== 4 &&
      (ch === 1 || ch === 2) &&
      duration - local < 4 &&
      a.playing &&
      !this.warming.has(ch)
    ) {
      this.warming.add(ch)
      const next = ch === 1 ? 2 : 3
      const hall = (this.halls[next] ??= createHall(next))
      void r.compileAsync(hall.scene, hall.camera).catch(() => this.warming.delete(ch))
    }
    const gl = !!r && !this.lost && this.quality !== 4 && (this.studio || (ch > 1 && ch < 6))
    const blend = this.studio ? undefined : crossing(t, s.starts, s.duration)
    this.chapter = ch
    if (this.particle >= 0 && (ch !== 4 || blend?.to === 5 || this.studio || !gl || a.playing))
      this.markParticle(-1)
    this.canvas.style.display = gl && !blend ? 'block' : 'none'
    Object.assign(this.stats, {
      renderer: gl ? 'WebGL2' : 'Canvas 2D',
      geometries: r?.info.memory.geometries ?? 0,
      textures: r?.info.memory.textures ?? 0,
      scale,
      webgl2: !!r && !this.lost,
      width: W,
      height: H,
      quality: q,
      calls: 0,
      triangles: 0,
      particles: 0,
    })
    this.metrics = {}
    const canRender = !!r && !this.lost && this.quality !== 4
    const renderWorld = (world: number, ctx: CanvasRenderingContext2D) => {
      const age = Math.max(0, t - s.starts[world])
      const frame = {
        ...f,
        local: age,
        progress: Math.min(1, age / Math.max(0.001, (s.starts[world + 1] ?? s.duration) - s.starts[world])),
      }
      if (!this.studio && world === 3) {
        frame.pitch = s.vocalPitch?.[index] || f.pitch
        frame.width = s.vocalWidth?.[index] ?? f.width
        frame.rms = s.activation?.vocals?.[index] ?? f.rms
      }
      if (canRender && (this.studio || (world >= 2 && world <= 5))) {
        if (this.canvas.width !== W || this.canvas.height !== H) r.setSize(W, H, false)
        const view = this.studio
          ? (this.rig ??= createStudio())
          : world === 2 || world === 3
            ? (this.halls[world] ??= createHall(world))
            : (this.cosmos ??= createCosmos())
        if (view === this.rig) this.rig.update(frame, this.focus)
        else if (view === this.cosmos)
          this.stats.particles = this.cosmos.update(frame, this.opts, world, W, H)
        else (view as ReturnType<typeof createHall>).update(frame)
        if (world === ch) this.metrics = { ...view.metrics }
        r.render(view.scene, view.camera)
        this.stats.calls += r.info.render.calls
        this.stats.triangles += r.info.render.triangles
        return this.canvas
      }
      if (ctx.canvas.width !== W || ctx.canvas.height !== H) {
        ctx.canvas.width = W
        ctx.canvas.height = H
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      if (!this.studio) signal(ctx, w, h, frame, world, a, this.count, this.solo, this.opts)
      if (this.studio) {
        const filter = this.focus.split(/[:@]/)[0]
        c.fillStyle = '#07090e'
        c.fillRect(0, 0, w, h)
        c.save()
        c.translate(w * (0.38 + this.x * 0.15), h * (0.5 + this.y * 0.2))
        c.scale(f.zoom, f.zoom)
        const { candidates } = query(s, t, instruments.includes(filter) ? filter : 'all')
        for (const n of s.notes ?? []) {
          if (
            n.time + n.duration < t - 2 ||
            n.time > t + 4 ||
            (instruments.includes(filter) && n.instrument !== filter)
          )
            continue
          c.fillStyle = n.time <= t && n.time + n.duration > t ? '#ffdb97' : '#69cddd87'
          c.fillRect(
            ((n.time - t) * w) / 6,
            ((60 - n.midi) * h) / 100,
            Math.max(2, (n.duration * w) / 6),
            Math.max(2, h / 120),
          )
        }
        c.fillStyle = '#fff'
        c.fillRect(0, -h / 2, 1, h)
        c.restore()
        this.metrics = { nearby: candidates.length }
      }
      return ctx.canvas
    }
    if (!blend) {
      if (gl && overlay.width !== 1) overlay.width = 1
      renderWorld(ch, c)
      return
    }
    // Copy the first pass while its WebGL drawing buffer is valid. Both passes
    // use the same audio clock. No frame history, readPixels or second GL context.
    if (overlay.width !== W || overlay.height !== H) {
      overlay.width = W
      overlay.height = H
    }
    const first = renderWorld(blend.from, c)
    c.setTransform(1, 0, 0, 1, 0, 0)
    if (first !== overlay) c.drawImage(first, 0, 0)
    const second = renderWorld(
      blend.to,
      (this.secondary ??= document.createElement('canvas').getContext('2d')!),
    )
    c.globalAlpha = blend.mix
    c.drawImage(second, 0, 0)
    c.globalAlpha = 1
    c.setTransform(scale, 0, 0, scale, 0, 0)
    bridge(c, w, h, f, blend.to, blend.mix, a.buffer.getChannelData(0), a.buffer.sampleRate)
    Object.assign(this.metrics, { transition: blend.to, mix: blend.mix })
  }
}
