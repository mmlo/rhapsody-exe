import type { Frame } from '../types'

// Limit both sides by neighbouring chapter lengths, including short local uploads.
export function crossing(t: number, starts: number[], duration: number) {
  for (let i = 1; i < starts.length; i++) {
    const at = starts[i]
    const half = Math.min(1.25, (at - starts[i - 1]) * 0.34, ((starts[i + 1] ?? duration) - at) * 0.34)
    if (half <= 0 || Math.abs(t - at) >= half) continue
    const u = 0.5 + (0.5 * (t - at)) / half
    return { from: i - 1, to: i, mix: u * u * (3 - 2 * u) }
  }
}

export function bridge(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  f: Frame,
  to: number,
  mix: number,
  pcm: Float32Array,
  rate: number,
) {
  if (!f.motion) return
  const length = Math.min(w, h),
    tau = 2 * Math.PI,
    strength = Math.sin(Math.PI * mix)
  const sample = Math.floor(f.t * rate)
  const compact = w < h * 0.93
  const radius = compact ? Math.min(w * 0.29, h * 0.135) : length * 0.245
  const amp = f.chroma
  // A continuous family of twelve paths. Keep the same point index and pitch class
  // on both sides of the cut so seeking to a timestamp recreates the same geometry.
  function point(ch: number, u: number, k: number) {
    const a = tau * u,
      phase = (k * tau) / 12,
      d = k / 11,
      v = amp[k] || 0
    const r = 0.12 + 0.26 * d + 0.04 * v,
      theta = a + phase
    switch (ch) {
      case 0:
        return [
          (u - 0.5) * w * 0.94,
          (pcm[sample + Math.round(1024 * u)] || 0) * length * 0.38 + (d - 0.5) * length * 0.1,
        ]
      case 1:
        return [
          (compact ? 0 : -0.225 * w) + radius * (0.81 * Math.cos(theta) * (1 - d * 0.77) + 0.52 * (d - 0.5)),
          (compact ? -0.15 * h : 0) + radius * Math.sin(theta) * (1 - d * 0.77),
        ]
      case 2: {
        const tooth = (0.5 + 0.5 * Math.tanh(6 * Math.cos(18 * a))) * 0.037
        return [
          length * ((d - 0.5) * 0.58 + (0.14 + tooth) * Math.cos(theta)),
          length * (0.025 + (0.14 + tooth) * Math.sin(theta)),
        ]
      }
      case 3:
        return [
          length * (0.48 * Math.cos(a) * r + 0.76 * (d - 0.5)),
          length * (0.53 * Math.sin(a) * r + 0.15 * Math.sin(phase)),
        ]
      case 4: {
        const angle = phase + u * 4.8 + f.t * 0.28
        return [
          length * 0.54 * u * Math.cos(angle),
          length * u * (0.25 * Math.sin(angle) + 0.13 * Math.cos(angle)),
        ]
      }
      case 5:
        return [length * r * Math.cos(theta), length * r * (0.19 * Math.sin(theta) - 0.24 * Math.cos(theta))]
      default:
        return [length * u * Math.cos(phase + u * 5) * 0.64, length * u * Math.sin(phase + u * 5) * 0.32]
    }
  }
  c.save()
  c.translate(w * (0.5 + 0.2 * f.x), h * (0.5 + 0.15 * f.y))
  c.scale(f.zoom, f.zoom)
  c.globalCompositeOperation = 'lighter'
  for (let k = 0; k < 12; k++) {
    const energy = amp[k] || 0
    const color = k % 3 === 0 ? '#ffe5aa' : k % 3 === 1 ? '#74cfff' : '#efa361'
    c.strokeStyle = c.fillStyle = color
    c.globalAlpha = strength * (0.09 + 0.46 * energy)
    c.lineWidth = 0.65 + energy * 0.8
    c.beginPath()
    const steps = to === 2 || to === 3 ? 216 : 120
    for (let j = 0; j <= steps; j++) {
      const u = j / steps,
        [x, y] = point(to - 1, u, k),
        [X, Y] = point(to, u, k)
      c.lineTo(x + (X - x) * mix, y + (Y - y) * mix)
    }
    c.stroke()
    const u = (f.t * 0.32 + k * 0.39) % 1,
      [x, y] = point(to - 1, u, k),
      [X, Y] = point(to, u, k)
    c.beginPath()
    c.arc(x + (X - x) * mix, y + (Y - y) * mix, 1 + energy * (2 + 2 * f.pulse), 0, tau)
    c.fill()
  }
  c.restore()
}
