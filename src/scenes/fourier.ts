import type { Frame } from '../types'
import type { Transport } from '../audio/transport'

const tau = 2 * Math.PI
const ice = '#83efff',
  gold = '#ffce88'

/** Local coordinates under signal's camera. The real axis stays vertical.
 * Each consecutive complex plane is displaced along z by rank. */
export function fourier(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  f: Frame,
  a: Transport,
  count: number,
  solo: number,
) {
  const t = f.motion ? f.t : Math.floor(f.t * 4) / 4
  const list = a.components(t, count)
  const { dry, wet, error } = a.trace(t, count, solo)
  const compact = w < h * 0.93
  const r = compact ? Math.min(w * 0.29, h * 0.135) : Math.min(w, h) * 0.245
  const originX = compact ? 0 : -w * 0.225,
    originY = compact ? -h * 0.15 : 0
  const theta = 0.59 + 0.17 * Math.sin(f.local * 0.24) * f.motion,
    co = Math.cos(theta),
    si = Math.sin(theta)
  const left = compact ? -w * 0.41 : w * 0.05,
    baseline = compact ? h * 0.2 : 0,
    span = w * (compact ? 0.82 : 0.39),
    height = r * 0.65
  const seen = Math.min(64, list.length)
  const rank = solo || Math.min(a.inspected, list.length)
  const selected = list[rank - 1]
  const hits: { x: number; y: number; radius: number; rank: number }[] = []
  const line = (x: number, y: number, x1: number, y1: number, color: string, width = 1) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x1, y1)
    c.stroke()
  }
  const dot = (x: number, y: number, size: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, size, 0, tau)
    c.fill()
  }
  const glow = (x: number, y: number, size: number, color: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, size)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(x - size, y - size, size * 2, size * 2)
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.font = '13px "IBM Plex Mono", monospace'
  c.textAlign = 'center'
  // Normalize by the maximum radial excursion, keeping a single amplitude scale.
  let x = 0,
    y = 0,
    reach = 0.003
  for (const [i, v] of list.entries()) {
    if (solo && i + 1 !== solo) continue
    reach = Math.max(reach, Math.hypot(x, y) + v.amplitude)
    x += v.amplitude * Math.sin(v.phase)
    y -= v.amplitude * Math.cos(v.phase)
  }
  const mag = r / reach,
    depth = solo ? 0 : r * (compact ? 0.96 : 1.17)
  const x0 = originX - depth * 0.5 * si
  glow(originX, originY, 1.55 * r, '#197aa646')
  // A calibrated polar graticule at z=0
  for (let i = 0; i < 120; i++) {
    const angle = (tau * i) / 120,
      dx = Math.cos(angle) * co * r,
      dy = Math.sin(angle) * r
    const length = i % 10 === 0 ? 1.158 : 1.12
    line(
      x0 + dx * 1.09,
      originY + dy * 1.09,
      x0 + dx * length,
      originY + dy * length,
      i % 10 === 0 ? '#99ebffa8' : '#7edcff4c',
    )
  }
  line(x0, originY - r * 1.08, x0, originY + r * 1.08, '#8aedff42')
  line(x0 - r * 1.08 * co, originY, x0 + r * 1.08 * co, originY, '#8aedff42')
  // Project the rear plane and four depth rails behind the strongest component.
  if (depth > 0) {
    for (let j = 1; j <= 4; j++) {
      const plane = x0 + depth * si * j * 0.25
      c.beginPath()
      c.ellipse(plane, originY, r * co, r, 0, 0, tau)
      c.strokeStyle = '#73dcfa19'
      c.stroke()
    }
    for (let j = 0; j < 8; j++) {
      const phi = (j * tau) / 8,
        px = x0 + r * co * Math.cos(phi),
        py = originY + r * Math.sin(phi)
      line(px, py, px + depth * si, py, '#87e5ff24')
    }
  }
  c.fillStyle = ice
  c.fillText('Re', x0, originY - r * 1.21)
  c.fillText('Im', x0 + r * 1.28 * co, originY + 4)
  x = 0
  y = 0
  let tipX = x0,
    tipY = originY
  const duration = wet.length / a.buffer.sampleRate
  for (const [i, v] of list.entries()) {
    if (solo && i + 1 !== solo) continue
    const z = depth * Math.sqrt(i / Math.max(1, list.length - 1))
    const cx = x0 + co * x + si * z,
      cy = originY + y,
      R = v.amplitude * mag
    x += R * Math.sin(v.phase)
    y -= R * Math.cos(v.phase)
    const px = x0 + co * x + si * z,
      py = originY + y
    if (i < seen || i + 1 === rank) {
      const active = i + 1 === rank
      c.globalAlpha = active ? 1 : Math.min(0.93, 0.36 + R / (0.23 * r))
      line(tipX, tipY, cx, cy, '#fcdbae70', 1)
      if (R > 0.2) {
        const color = active ? gold : v.frequency < 250 ? '#9cc8ff' : v.frequency < 1000 ? ice : '#d2b0ff'
        hits.push({ x: cx, y: cy, radius: R, rank: i + 1 })
        c.lineWidth = active ? 1.75 : 1
        c.strokeStyle = color + (active ? 'ed' : '80')
        c.beginPath()
        c.ellipse(cx, cy, R * co, R, 0, 0, tau)
        c.stroke()
        if ((i < 8 && R > r * 0.08) || active) {
          // A short time helix, whose winding rate is the measured bin frequency.
          const turns = Math.min(duration * v.frequency, 5),
            steps = 32 + Math.ceil(turns * 30)
          c.strokeStyle = color + (active ? '52' : '22')
          c.lineWidth = 0.8
          c.beginPath()
          for (let j = 0; j <= steps; j++) {
            const u = j / steps,
              angle = v.phase + u * tau * turns
            c.lineTo(cx + co * R * Math.sin(angle) + si * u * r * 0.5, cy - R * Math.cos(angle))
          }
          c.stroke()
          glow(px, py, active ? 23 : 8, color + (active ? '85' : '49'))
        }
        line(cx, cy, px, py, active ? '#fff6d4' : '#cffaffb8', active ? 2 : 1)
        dot(px, py, active ? 3.8 : 1.9, color)
      }
    }
    c.globalAlpha = 1
    tipX = px
    tipY = py
  }
  const transform = c.getTransform().inverse()
  c.canvas.onclick = (e) => {
    if (a.time < f.score.starts[1] || a.time >= f.score.starts[2]) return
    const box = c.canvas.getBoundingClientRect()
    const p = new DOMPoint(
      ((e.clientX - box.left) * c.canvas.width) / box.width,
      ((e.clientY - box.top) * c.canvas.height) / box.height,
    ).matrixTransform(transform)
    let best = 14
    for (const hit of hits) {
      const delta = Math.abs(Math.hypot((p.x - hit.x) / co, p.y - hit.y) - hit.radius)
      if (delta < best) {
        a.inspected = hit.rank
        best = delta
      }
    }
  }
  let peak = 0.01
  for (let j = 0; j < dry.length; j++) peak = Math.max(peak, Math.abs(dry[j]), Math.abs(wet[j]))
  const gain = height / peak
  c.textAlign = 'left'
  for (let i = -3; i <= 3; i++)
    line(left, baseline + (i * height) / 3, left + span, baseline + (i * height) / 3, '#94f3ff2e')
  for (let i = 0; i <= 10; i++)
    line(left + (span * i) / 10, baseline - height, left + (span * i) / 10, baseline + height, '#91ecff1a')
  line(tipX, tipY, left, baseline - wet[0] * gain, '#ffe6b47f')
  dot(tipX, tipY, 3, '#fff')
  glow(tipX, tipY, 18, '#edc48c')
  for (const data of [dry, wet]) {
    c.beginPath()
    for (let i = 0; i < data.length; i++)
      c.lineTo(left + (span * i) / (data.length - 1), baseline - data[i] * gain)
    if (data === wet) {
      c.strokeStyle = '#29c5ff32'
      c.lineWidth = 5
      c.stroke()
    }
    c.lineWidth = data === wet ? 1.55 : 1
    c.strokeStyle = data === wet ? ice : '#ffbf7ec4'
    c.stroke()
  }
  c.fillStyle = gold
  c.fillText('PCM', left, baseline - height - 16)
  c.fillStyle = ice
  c.fillText(
    'Σ ' + (solo ? Number(!!selected) : list.length) + '   ·   ' + (duration * 1000).toFixed(2) + ' ms',
    left + 40,
    baseline - height - 16,
  )
  c.fillText('Δ RMS  ' + error.toFixed(6), left, baseline + height + 22)
  if (selected) {
    c.textAlign = 'center'
    c.fillStyle = gold
    c.fillText(
      '#' + rank + '   ' + selected.frequency.toFixed(1) + ' Hz    φ ' + selected.phase.toFixed(2) + ' rad',
      originX,
      originY + r * 1.29,
    )
    c.fillText(
      'A ' + selected.amplitude.toFixed(4) + '   Δ PCM ' + selected.contribution.toFixed(5),
      originX,
      originY + r * 1.29 + 16,
    )
  }
  c.restore()
}
