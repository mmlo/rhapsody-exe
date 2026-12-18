import type { RealityManager } from './manager'
import { keyMessage } from '../audio/protocol'
import { names, broadcast } from './manager'
import { parts, colors, near } from './score'
import { instrument, pitchName } from '../engine/timeline'
import { rng } from '../engine/options'
type C = CanvasRenderingContext2D
const tau = Math.PI * 2,
  gold = '#efc285'
function circle(c: C, x: number, y: number, r: number, color: string, fill = false) {
  c.beginPath()
  c.arc(x, y, Math.max(0.01, r), 0, tau)
  if (fill) {
    c.fillStyle = color
    c.fill()
  } else {
    c.strokeStyle = color
    c.stroke()
  }
}
function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
export function curtain(c: C, w: number, h: number, t: number, signal?: number[]) {
  const rand = rng(1975),
    mid = h * 0.527,
    H = Math.min(h * 0.21, w * 0.22)
  c.fillStyle = '#050608'
  c.fillRect(0, 0, w, h)
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(c, w * 0.24, mid, w * 0.34, '#7134143b')
  glow(c, w * 0.76, mid, w * 0.34, '#1c3d563e')
  const g = c.createLinearGradient(0, 0, w, 0)
  ;['#6b3216', '#f79b48', '#ffc078', '#ffe9bf', '#93ddfc', '#468bc7', '#153359'].forEach((v, i) =>
    g.addColorStop(i / 6, v),
  )
  c.strokeStyle = g
  c.fillStyle = g
  const N = Math.round(Math.min(w * 0.55, 740)),
    mx = w / N
  for (let j = 0; j < 64; j++) {
    const z = j / 63 - 0.5
    c.globalAlpha = 0.13 + 0.16 * Math.cos(z * 5) ** 2
    c.lineWidth = j % 11 === 0 ? 1.42 : 0.68
    c.beginPath()
    for (let i = 0; i <= N; i++) {
      const u = i / N,
        k = (u - 0.5) * 2
      const envelope = 0.12 + 1.04 * Math.exp(-((Math.abs(k) - 0.58) ** 2) / 0.061)
      const a = 15 * u + z * 3.3 + t * 0.48 + Math.sin(9 * u - t * 0.4)
      const y =
        mid +
        H *
          envelope *
          (Math.sin(a) * 0.62 +
            z * 0.42 +
            Math.sin(30 * u + t + z * 2) * 0.32 +
            Math.cos(u * 60 + t * 0.8 + z) * 0.09)
      c.lineTo(i * mx, y)
    }
    c.stroke()
  }
  for (let i = 0; i < Math.min(w * 2, 2700); i++) {
    const u = rand(),
      x = u * w,
      k = u - 0.5,
      amp = signal?.[Math.floor(u * signal.length)] ?? 0.4
    const y = mid + (rand() - 0.5) * H * (1.5 + amp * 1.6) * (Math.abs(k) * 1.7 + 0.25)
    c.globalAlpha = rand() ** 3 * 0.91
    c.fillRect(x, y, 0.4 + rand() * 1.6, 1.3)
  }
  c.globalAlpha = 0.63
  for (let i = 0; i < w; i += 2.6) {
    const u = i / w,
      v = signal?.[Math.floor(u * signal.length)] ?? 0.31
    const a = (0.03 + v * (0.5 + 0.5 * Math.sin(u * 24 + t) ** 2)) * H * (0.1 + 0.5 * Math.abs(u - 0.5))
    c.fillRect(i, mid - a, 0.9, 2 * a + 1)
  }
  c.restore()
}
export function opening(canvas: HTMLCanvasElement, m?: RealityManager) {
  const c = canvas.getContext('2d')!
  let frame = 0,
    last = -100
  function draw(now: number) {
    frame = requestAnimationFrame(draw)
    const d = Math.min(devicePixelRatio, 1.5),
      w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d)
      canvas.height = Math.round(h * d)
    } else if ((now - last < 50 || m?.reduced) && last > 0) return
    c.setTransform(d, 0, 0, d, 0, 0)
    last = now
    curtain(c, w, h, m?.reduced ? 0 : now * 0.00036, m?.s.rms)
  }
  frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}
function reel(c: C, x: number, y: number, r: number, t: number) {
  c.save()
  c.translate(x, y)
  glow(c, 0, 0, r * 1.6, '#d7842845')
  for (let i = 0; i < 150; i++) {
    const a = (tau * i) / 150
    c.save()
    c.rotate(a)
    c.fillStyle = i % 5 ? '#ebbc7340' : gold
    c.fillRect(0, r * 1.06, 1, i % 5 ? 3 : 8)
    c.restore()
  }
  c.rotate(t)
  const g = c.createConicGradient(0.5, 0, 0)
  ;[
    '#181a1b',
    '#856548',
    '#f8dfaa',
    '#3c3028',
    '#19181a',
    '#9a6b41',
    '#eed0a2',
    '#4d3a30',
    '#181a1b',
  ].forEach((v, i) => g.addColorStop(i / 8, v))
  circle(c, 0, 0, r, '#161311', true)
  for (let i = 0; i < 6; i++) {
    c.rotate(tau / 6)
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(-0.068 * r, 0.17 * r)
    c.lineTo(-0.15 * r, 0.86 * r)
    c.lineTo(0.15 * r, 0.86 * r)
    c.lineTo(0.068 * r, 0.17 * r)
    c.closePath()
    c.fillStyle = g
    c.fill()
    c.strokeStyle = '#efc28d55'
    c.stroke()
    circle(c, 0, 0.76 * r, r * 0.038, '#131111', true)
    circle(c, 0, 0.76 * r, r * 0.038, gold)
  }
  for (const scale of [1, 0.98, 0.9, 0.87, 0.24, 0.2, 0.16, 0.14, 0.058]) {
    c.lineWidth = scale === 0.9 || scale === 0.2 ? 0.103 * r : 1.3
    c.strokeStyle = g
    c.beginPath()
    c.arc(0, 0, r * scale, 0, tau)
    c.stroke()
  }
  for (let j = 0; j < 22; j++) circle(c, 0, 0, (0.45 + j * 0.018) * r, '#e054140e')
  c.restore()
}
export function analog(c: C, w: number, h: number, m: RealityManager, wave: Float32Array) {
  const a = m.a,
    t = a.time,
    s = Math.min(w, h),
    mobile = w < h
  c.save()
  c.translate(0, h * 0.47)
  const r = s * (mobile ? 0.207 : 0.197)
  for (const k of [-1, 1]) reel(c, w * 0.5 + k * r * 1.19, -r * 0.35, r, m.reduced ? 0 : -t * 0.72)
  c.globalCompositeOperation = 'lighter'
  glow(c, w * 0.5, r * 0.88, r * 1.5, '#b8652052')
  c.lineWidth = 1.1
  c.strokeStyle = '#ffe8c8'
  c.beginPath()
  for (let j = 0; j < 800; j++) {
    const u = j / 800
    c.lineTo(w * u, r * 0.88 - wave[Math.floor(u * wave.length)] * r * 0.78)
  }
  c.stroke()
  const data = m.s.rms
  for (let i = 0; i < w * 0.85; i += 2.6) {
    const u = i / (0.85 * w),
      v = data[Math.floor(data.length * u)] * s * 0.038
    c.fillStyle = u < t / a.duration ? gold : '#d2cdc382'
    c.fillRect(w * 0.075 + i, r * 1.4 - v, 1.2, 2 * v + 0.6)
  }
  c.restore()
}
export function layers(c: C, w: number, h: number, m: RealityManager) {
  const { a, s } = m
  const idx = Math.floor(a.time * s.fps),
    split = Math.min(1, m.elapsed * 1.2)
  const solo = parts.some((k) => a.mix[k]?.solo)
  parts.forEach((key, k) => {
    const mix = a.mix[key],
      y = h * (0.467 + (k - 2.5) * 0.073 * split)
    const level = mix?.mute || (solo && !mix?.solo) ? 0 : (mix?.volume ?? 1)
    const dx = (mix?.pan ?? 0) * w * 0.075
    const left = w * 0.23 + dx,
      width = w * 0.66
    c.save()
    c.translate(0, y)
    c.globalAlpha = level ? 0.95 : 0.42
    c.fillStyle = colors[k]
    c.font = '500 ' + Math.min(16, w * 0.034) + 'px "Space Grotesk"'
    c.fillText(instrument(key, m.pt), w * 0.045, 5)
    glow(c, left + width / 2, 0, h * 0.14, colors[k] + '27')
    c.fillStyle = colors[k]
    c.fillRect(left, 0, width, 0.7)
    for (let i = 0; i < width; i += 2.5) {
      const u = i / width,
        p = idx + Math.floor((u - 0.5) * 4 * s.fps)
      const energy = s.activation?.[key]?.[p] ?? 0
      const dy = 0.62 + Math.min(h * 0.034, Math.sqrt(energy) * level * h * 0.034)
      c.fillRect(left + i, -dy, 1.55, 2 * dy)
    }
    c.fillStyle = '#fff'
    c.fillRect(left + width / 2, -h * 0.03, 1, h * 0.06)
    if (level) c.fillRect(0.945 * w, -h * 0.022, 3, h * 0.044 * Math.max(0.04, Math.min(1, a.level(key) * 3)))
    c.restore()
  })
}
export function orchestra(c: C, w: number, h: number, m: RealityManager, id: number) {
  const { a } = m,
    s = Math.min(w, h)
  const time = a.time,
    notes = near(m.plan.rows, time, -4, 6)
  const y = h * 0.56,
    span = 0.74 * w
  c.save()
  const tint = id === 6 ? '#66f8a1' : id === 9 ? '#5beafe' : '#ffc279'
  glow(c, w * 0.5, y, s * 0.49, tint + '21')
  for (let lane = 0; lane < 46; lane++) {
    const x = (lane / 45 - 0.5) * span
    c.beginPath()
    c.moveTo(w * 0.5 + x * 1.34, h * 0.75)
    c.lineTo(w * 0.5 + x * 0.25, h * 0.235)
    c.strokeStyle = '#cdbefe22'
    c.stroke()
  }
  c.fillStyle = tint
  c.fillRect(0.09 * w, y, 0.82 * w, 1)
  c.globalCompositeOperation = 'lighter'
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i],
      d = n.time - time,
      age = -d,
      hit = age >= 0 && age < n.duration
    if (age > n.duration + 0.85) continue
    const tone = colors[n.route],
      z = 1 / (1 + Math.max(-0.24, d * 0.26))
    const X = (n.midi - 60) / 75
    const x = w * 0.5 + Math.max(-0.47, Math.min(0.47, X * z)) * w,
      Y = y - 0.57 * h * (1 - z)
    c.globalAlpha = n.disabled ? 0.17 : hit ? 1 : Math.min(0.85, z)
    c.strokeStyle = n.disabled ? '#f73d33' : tone
    c.lineWidth = (1.4 + n.velocity / 24) * z
    c.beginPath()
    for (let j = 0; j <= 10; j++) {
      const u = j / 10,
        b = n.bend[Math.floor(u * (n.bend.length - 1))] || 0
      c.lineTo(x + (w * b) / 75, Y - z * u * Math.min(n.duration * 0.105 * h, s * 0.23))
    }
    c.stroke()
    if (hit && !n.disabled) {
      glow(c, x, Y, s * 0.063, tone + '8a')
      circle(c, x, Y, 3 + n.velocity * 0.034, 'white', true)
    }
    if (n.id === m.selected) circle(c, x, Y, 13, gold)
  }
  c.restore()
}
export function binary(c: C, w: number, h: number, m: RealityManager) {
  const p = m.proof
  if (!p) return
  const n = m.bitScale === 1 ? 32 : 16,
    sz = Math.min(28, (w * 0.88) / n)
  c.save()
  c.translate(w * 0.5, h * 0.45)
  c.textAlign = 'center'
  c.font = sz * 0.79 + 'px "IBM Plex Mono"'
  const bits = p.bits.slice(-n * 4)
  if (m.elapsed < 0.55) {
    c.font = '80px "IBM Plex Mono"'
    c.fillStyle = '#beadff'
    c.fillText('0', 0, 20)
  } else {
    for (let i = 0; i < bits.length; i++) {
      if (i > Math.max(4, (m.elapsed - 0.5) * 105)) break
      const x = ((i % n) + 0.5 - n * 0.5) * sz,
        y = (Math.floor(i / n) - 1.5) * sz * 1.25
      c.fillStyle = bits[i] === '1' ? '#fcf7ff' : '#9076e1'
      c.fillText(bits[i], x, y)
    }
  }
  glow(c, 0, 0, sz * n * 0.6, '#743ff237')
  const row = h * 0.127
  c.beginPath()
  for (let j = 0; j < bits.length; j++) {
    const x = (j / bits.length - 0.5) * sz * n
    c.lineTo(x, row - Number(bits[j]) * 14)
  }
  c.strokeStyle = '#ebc1ff'
  c.stroke()
  p.noiseSpectrum.forEach((v, i) => {
    c.fillStyle = '#8063b9'
    c.fillRect((i / 32 - 0.5) * sz * n, row + 20, (sz * n) / 32 - 2, Math.max(1, v * 27))
  })
  c.restore()
}
const beacon = keyMessage(broadcast).keyed
export function finale(c: C, w: number, h: number, m: RealityManager, wave: Float32Array) {
  const { a, s } = m,
    t = a.time,
    last = s.starts[6],
    span = a.duration - last,
    p = Math.max(0, (t - last) / span)
  const size = Math.min(w, h),
    k = Math.min(1, (t - m.cues.at(-1)![0]) * 0.36)
  const notes = near(m.plan.rows, t, -0.8, 1.8),
    idx = Math.min(s.rms.length - 1, Math.floor(t * s.fps))
  c.save()
  c.translate(w * 0.5, h * 0.477)
  c.globalCompositeOperation = 'lighter'
  const orbit = size * (0.32 - 0.105 * k) * (1 - Math.min(1, p * 3))
  const pcm = a.buffer.getChannelData(0),
    right = a.buffer.getChannelData(a.buffer.numberOfChannels - 1)
  const at = Math.floor(t * a.buffer.sampleRate),
    mono = (i: number) => ((pcm[i] || 0) + (right[i] || 0)) * 0.5
  const r = size * 0.037
  c.textAlign = 'center'
  c.lineWidth = 1.1
  for (let i = 0; i < 10 && p < 0.34; i++) {
    const angle = (i * tau) / 10 - 0.5 * Math.PI + (m.reduced ? 0 : 0.08 * Math.sin(t * 0.32))
    const x = Math.cos(angle) * orbit * (w > h ? 1.68 : 1.32),
      y = Math.sin(angle) * orbit * (w > h ? 1 : 1.66)
    c.strokeStyle = colors[i % 6] + '62'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(x, y)
    c.stroke()
    glow(c, x, y, size * 0.095, colors[i % 6] + '58')
    circle(c, x, y, size * 0.045, colors[i % 6] + '98')
    c.fillStyle = colors[i % 6]
    c.textAlign = 'center'
    c.font = '11px "IBM Plex Mono"'
    if (p === 0 && w > 710) c.fillText(names[i][+m.pt], x, y + size * 0.045 + 14)
    else if (p === 0) c.fillText(String(i + 1).padStart(2, '0'), x, y + r + 15)
    c.strokeStyle = c.fillStyle
    if (i === 0 || i === 4 || i === 6) {
      c.beginPath()
      const tone = notes.find((n) => n.time <= t && t < n.time + n.duration)
      for (let j = 0; j < 64; j++) {
        const tt = t + (j - 32) * 0.0001
        const sample =
          i === 0
            ? mono(at - 64 + j) * 2
            : i === 4
              ? beacon[Math.floor(t / 0.08 + j / 3) % beacon.length] - 0.5
              : tone
                ? (Math.sign(Math.sin(tt * tau * 440 * 2 ** ((tone.midi - 69) / 12))) * tone.velocity) / 170
                : 0
        c.lineTo(x + (j / 32 - 1) * r, y - r * sample)
      }
      c.stroke()
    } else if (i === 1) {
      parts.forEach((part, j) => {
        const height = Math.min(1, s.activation?.[part]?.[idx] ?? 0) * r
        c.fillStyle = colors[j]
        c.fillRect(x + (j - 2.5) * r * 0.31, y - height, 2, 2 * height + 1)
      })
    } else if (i === 8) {
      c.font = Math.max(7, r * 0.38) + 'px monospace'
      for (let row = 0; row < 3; row++)
        c.fillText(
          Array.from({ length: 6 }, (_, j) => (mono(at - 18 + row * 6 + j) >= 0 ? '1' : '0')).join(''),
          x,
          y + (row - 0.72) * r * 0.46,
        )
    } else if (i === 5) {
      let px = x,
        py = y
      for (const [rank, component] of a.components(t, 4).slice(0, 4).entries()) {
        const radius = (r * 0.47) / (rank + 1),
          angle = tau * component.frequency * t * 0.005
        circle(c, px, py, radius, colors[i % 6] + '99')
        px += radius * Math.cos(angle)
        py += radius * Math.sin(angle)
        circle(c, px, py, 1.7, 'white', true)
      }
    } else
      for (const n of notes.slice(0, 30)) {
        const d = (n.time - t) * 0.55,
          theta = (tau * (n.midi % 12)) / 12 + d
        const lane = (n.midi % 12) / 6 - 1
        c.fillStyle = colors[n.route]
        if (i === 2) c.fillRect(x + lane * r, y - d * r, 2, Math.min(r * 0.55, n.duration * r))
        if (i === 3)
          circle(
            c,
            x + lane * r,
            y + 0.55 * r - r * 1.4 * Math.abs(d),
            Math.abs(d) < 0.055 ? 4 : 1.8,
            c.fillStyle,
            true,
          )
        if (i === 7 && n.instrument !== 'drums')
          circle(c, x + r * Math.cos(theta), y + r * 0.68 * Math.sin(theta), 1.65, c.fillStyle, true)
        if (i === 9) {
          const progress = 1 - Math.min(1, Math.abs(d) * 1.8)
          circle(c, x * (1 - progress), y * (1 - progress), 1.8, c.fillStyle, true)
        }
      }
  }
  c.fillStyle = gold
  if (p < 0.7) {
    const width = w * (0.32 + 0.57 * Math.min(1, p * 4))
    for (let j = 0; j < 256; j++) {
      const v = wave[j * 3] || 0
      if (p < 0.4) c.fillRect(width * (j / 256 - 0.5), 0, 1, v * h * 0.4 + 0.7)
      else if (j % 6 === 0) {
        c.font = '12px monospace'
        c.fillText(String((Math.floor(v * 32767) >> ((j / 6) % 16)) & 1), width * (j / 256 - 0.5), v * h)
      }
    }
  } else {
    c.font = '68px monospace'
    c.textAlign = 'center'
    c.fillText('0', 0, 0)
  }
  c.restore()
}
