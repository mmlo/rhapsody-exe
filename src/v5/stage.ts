import { WebGLRenderer } from 'three'
import { createWorld } from './worlds'
import { analog, binary, orchestra, layers, finale } from './drawing'
import { fourier } from '../scenes/fourier'
import { defaults } from '../engine/options'
import type { Frame } from '../types'
import type { RealityManager } from './manager'
import { near, parts } from './score'
const kinds = { 3: 'machine', 4: 'radio', 6: 'retro', 7: 'box', 9: 'network' } as const

export function mount(canvas: HTMLCanvasElement, m: RealityManager) {
  const c = canvas.getContext('2d')!,
    off = document.createElement('canvas'),
    old = document.createElement('canvas'),
    backup = old.getContext('2d')!
  const gl = off.getContext('webgl2', { alpha: false, antialias: false })
  const r = gl ? new WebGLRenderer({ canvas: off, context: gl, alpha: false }) : undefined
  const { a, s } = m
  const wave = new Float32Array(1024),
    spectrum = new Uint8Array(512)
  let world: ReturnType<typeof createWorld> | undefined,
    previous = -1,
    started = 0,
    last = 0,
    frames = 0,
    raf = 0,
    quality = innerWidth < 700 ? 0 : 1,
    x = 0,
    y = 0,
    zoom = 1
  let grab:
    | { x: number; y: number; key?: string; tune?: number; pan: number; volume: number; travel: number }
    | undefined
  const limit = (v: number) => Math.max(-1, Math.min(1, v))
  canvas.onpointerdown = (e) => {
    const rect = canvas.getBoundingClientRect(),
      k = Math.round(((e.clientY - rect.top) / rect.height - 0.467) / 0.073 + 2.5)
    const key = m.id === 1 && m.hasLayers ? parts[k] : undefined
    if (key && !m.intro) m.snapshot()
    if (m.intro) return
    const dial = m.id === 4 && e.clientX - rect.left > rect.width * 0.54
    if (dial) m.snapshot()
    grab = {
      tune: dial ? a.radio.tune : undefined,
      x: e.clientX,
      y: e.clientY,
      key,
      pan: key ? a.mix[key].pan : 0,
      volume: key ? a.mix[key].volume : 1,
      travel: 0,
    }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!grab) return
    const dx = (e.clientX - grab.x) / canvas.clientWidth,
      dy = (e.clientY - grab.y) / canvas.clientHeight
    grab.travel += Math.abs(dx) + Math.abs(dy)
    if (grab.tune !== undefined) {
      m.tune(Math.max(250, Math.min(1200, Math.round(grab.tune + 1400 * (dx - dy)))))
    } else if (grab.key) {
      m.auto = false
      m.stopGuide()
      m.chosenLayer = grab.key
      a.setChannel(grab.key, {
        pan: limit(grab.pan + dx * 3),
        volume: Math.max(0, Math.min(1.5, grab.volume - dy * 3)),
      })
    } else {
      x = limit(x + dx * 2)
      y = limit(y + dy * 2)
      grab.x = e.clientX
      grab.y = e.clientY
    }
  }
  canvas.onpointerup = (e) => {
    if (grab && grab.travel < 0.012) {
      if (grab.key) {
        const key = grab.key
        m.stopGuide()
        m.auto = false
        m.chosenLayer = key
        const was = a.mix[key].solo
        for (const k of parts) a.setChannel(k, { solo: k === key && !was, mute: false })
        m.notice = was
          ? m.l('All tracks', 'Todas as pistas')
          : m.l('Solo · tap again to restore', 'Solo · toque de novo para restaurar')
      } else if (m.id === 2) {
        const rect = canvas.getBoundingClientRect()
        const px = (e.clientX - rect.left) / rect.width,
          py = (e.clientY - rect.top) / rect.height
        const candidates = near(m.plan.rows, a.time, -2, 6)
        const dist = (n: (typeof candidates)[number]) => {
          const z = 1 / (1 + Math.max(-0.24, (n.time - a.time) * 0.26))
          return Math.hypot(0.5 + ((n.midi - 60) / 75) * z - px, 0.56 - 0.57 * (1 - z) - py)
        }
        const v = candidates.sort((l, r) => dist(l) - dist(r))[0]
        if (v) {
          m.stopGuide()
          m.selected = v.id
          m.notice = '#' + v.id + ' · MIDI ' + v.midi
        }
      }
    }
    grab = undefined
  }
  canvas.onpointercancel = () => {
    grab = undefined
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom = Math.min(2.8, Math.max(0.55, zoom * Math.exp(-e.deltaY * 0.001)))
  }
  off.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    previous = -1
  })
  const paint = (now: number) => {
    raf = requestAnimationFrame(paint)
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || document.hidden) return
    if (!last) last = now
    if (now - last > 1200) {
      m.stage.fps = Math.round((frames * 10000) / (now - last)) / 10
      if (m.stage.fps < 32) quality = 0
      if (m.stage.fps > 54 && w > 900) quality = 1
      last = now
      frames = 0
    }
    frames++
    m.stage.frames++
    const q = m.quality < 0 ? quality : m.quality
    const d = Math.min(
      devicePixelRatio,
      q === 0 ? 0.8 : q === 1 ? 1.1 : 1.7,
      Math.sqrt([580000, 1450000, 2400000, 2400000][q] / (w * h)),
    )
    const W = Math.round(w * d),
      H = Math.round(h * d)
    const t = a.time,
      id = m.compare >= 0 ? 0 : m.intro && m.phase === 2 ? 2 : m.id
    if (id !== previous) {
      if (previous !== -1) {
        old.width = canvas.width
        old.height = canvas.height
        backup.drawImage(canvas, 0, 0)
        started = now
      }
      previous = id
      world?.dispose()
      world = undefined
      x = y = 0
      zoom = 1
      canvas.onclick = null
    }
    if (W !== canvas.width || H !== canvas.height) {
      canvas.width = W
      canvas.height = H
    }
    c.setTransform(W / w, 0, 0, H / h, 0, 0)
    c.fillStyle = '#06070a'
    c.fillRect(0, 0, w, h)
    const i = Math.min(s.rms.length - 1, Math.floor(t * s.fps))
    const f: Frame = {
      t,
      local: m.elapsed,
      progress: t / a.duration,
      score: s,
      index: i,
      aspect: w / h,
      x,
      y,
      zoom,
      follow: m.follow,
      motion: m.reduced ? 0 : 1,
      quality: q,
      opts: defaults,
      rms: s.rms[i],
      high: s.high[i],
      mid: s.mid[i],
      bass: s.bass[i],
      width: s.width[i],
      flux: s.flux[i],
      pitch: s.pitch[i],
      chroma: s.chroma[i],
      pulse: Math.exp(-7 * (t - (s.onsets.findLast((v) => v <= t) ?? -10))),
    }
    a.analyser.getFloatTimeDomainData(wave)
    const kind = kinds[id as keyof typeof kinds]
    const useGL = r && !gl?.isContextLost() && kind && q !== 3
    m.stage.gl = !!useGL
    m.stage.quality = q
    if (useGL && r) {
      world ??= createWorld(kind)
      if (off.width !== W || off.height !== H) r.setSize(W, H, false)
      a.analyser.getByteFrequencyData(spectrum)
      world.update(f, {
        events: m.plan.rows,
        hero: m.hero,
        follow: m.follow,
        blocked: m.edits.blocked,
        tune: a.radio.tune,
        strength: m.strength,
        voices: m.proof?.voices ?? 0,
        bits: a.options.depth,
        fault: m.edits.fault,
        backup: m.edits.backup,
        winding: a.rate,
        waveform: wave,
        spectrum,
        clockTime: m.elapsed,
        pt: m.pt,
        instructions: m.proof?.instructions,
        decoded: m.message,
      })
      r.render(world.scene, world.camera)
      m.stage.calls = r.info.render.calls
      m.stage.geometries = r.info.memory.geometries
      c.drawImage(off, 0, 0, w, h)
    } else if (m.finale && m.compare < 0) finale(c, w, h, m, wave)
    else if (id === 0) analog(c, w, h, m, wave)
    else if (id === 1 && m.hasLayers) layers(c, w, h, m)
    else if (id === 5) {
      c.save()
      c.translate(w * 0.5, h * 0.46)
      c.scale(0.9, 0.83)
      fourier(c, w, h, f, a, m.count, m.solo)
      c.restore()
    } else if (id === 8) binary(c, w, h, m)
    else orchestra(c, w, h, m, id)
    if (started > 0 && now - started < 600 && !m.reduced) {
      c.save()
      const u = (now - started) / 600
      c.globalAlpha = (1 - u) ** 2
      c.drawImage(old, -w * 0.08 * u, -h * 0.08 * u, w * (1 + 0.16 * u), h * (1 + 0.16 * u))
      c.restore()
    }
  }
  raf = requestAnimationFrame(paint)
  return () => {
    cancelAnimationFrame(raf)
    world?.dispose()
    r?.dispose()
    r?.forceContextLoss()
    canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null
    canvas.onclick = null
    canvas.onwheel = null
  }
}
