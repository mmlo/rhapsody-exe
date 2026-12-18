import { rng } from './options'
export function overture(canvas: HTMLCanvasElement, limited = false) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  let id = 0,
    last = -1,
    w = 0,
    h = 0
  const reduce = limited
  function paint(time: number) {
    id = requestAnimationFrame(paint)
    const W = canvas.clientWidth,
      H = canvas.clientHeight,
      d = Math.min(devicePixelRatio, 2, 2200 / W)
    if (w === W && h === H && (time - last < 65 || reduce)) return
    last = time
    w = W
    h = H
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d)
      canvas.height = Math.round(h * d)
    }
    const rand = rng(1975),
      t = reduce ? 0 : time * 0.00031,
      narrow = w / h < 0.9
    ctx.setTransform(d, 0, 0, d, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#050506'
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    function glow(x: number, y: number, r: number, color: string) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, color)
      g.addColorStop(1, '#00000000')
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    glow(0.1 * w, 0.54 * h, w * 0.34, '#62310d38')
    glow(0.95 * w, 0.49 * h, w * 0.35, '#7940122a')
    for (let i = 0; i < Math.min(1600, w * 1.3); i++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() ** 5 * 1.3 + 0.23
      ctx.fillStyle = 'rgba(255,220,173,' + (0.2 + 0.17 * Math.sin(i + t * 3)) * rand() + ')'
      ctx.fillRect(x, y, r, r)
    }
    for (let side = 0; side < 2; side++) {
      ctx.save()
      if (side) {
        ctx.translate(w, 0)
        ctx.scale(-1, 1)
      }
      const len = narrow ? 0.77 : 0.76
      function curve(x: number, u: number) {
        const a = (side ? 0.12 : -0.09) + 0.06 * Math.sin(t + u * 2.4 + side)
        const z = x * (narrow ? 0.86 : 1)
        const top =
          0.52 +
          0.19 * Math.sin(z * 7.3 - 1.45 + a) +
          0.041 * Math.sin(z * 22 - 2.1 + t * 0.75 + side) * Math.exp(-4 * z)
        const low = 0.593 + 0.16 * Math.sin(z * 8 + 0.5 + a) - 0.16 * Math.exp(-(((z - 0.154) / 0.1) ** 2))
        const fold = 0.113 * Math.sin(z * 14.5 + u * 4.25 + t * 0.47 + side * 0.65) * Math.cos(6 * z - 0.76)
        return (
          h *
          ((top + (low - top) * u + fold + 0.088 * Math.sin(u * 5 + t + z * 8) * Math.exp(-z * 4)) *
            (narrow ? 0.53 : 0.95) +
            (narrow ? 0.33 : 0.036) +
            0.05 * (side ? 1 : -1) * Math.cos(z * 13 + 0.6) +
            0.05 * Math.sin(t * 0.6 + side * 2 + z * 9))
        )
      }
      const g = ctx.createLinearGradient(0, 0, w * len, 0)
      ;[
        [0, '#d4863a'],
        [0.14, '#ffc982'],
        [0.22, '#ffdb9e'],
        [0.34, '#ec9b4d'],
        [0.56, '#8e4c1d'],
        [0.83, '#4c2b12'],
        [1, '#000000'],
      ].forEach(([p, c]) => g.addColorStop(+p, String(c)))
      for (let j = 0; j < 268; j++) {
        const u = 0.5 + 0.5 * Math.sin((j / 268 - 0.5) * 3.14),
          hot = j % 31 === 0
        ctx.strokeStyle = g
        ctx.globalAlpha = hot ? 0.65 : 0.089 + rand() ** 4 * 0.28
        ctx.lineWidth = hot ? 1.1 : 0.44 + rand() * 0.48
        ctx.beginPath()
        for (let k = 0; k <= 160; k++) {
          const x = (k / 160) * len
          ctx.lineTo(x * w, curve(x, u))
        }
        ctx.stroke()
        if (hot) {
          ctx.lineWidth = 16
          ctx.globalAlpha = 0.063
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
      for (let j = 0; j < (narrow ? 2500 : 6300); j++) {
        const x = rand() ** 1.5 * 0.57,
          u = rand(),
          y = curve(x, u) + (rand() - 0.5) * rand() ** 3 * h * 0.45
        const r = rand() ** 7 * 1.6 + 0.25
        ctx.fillStyle = 'rgba(255,187,103,' + rand() ** 2 * 0.95 * Math.max(0, 1 - x * 2) + ')'
        ctx.fillRect(x * w, y, r, r)
        if (j % 135 === 0 && x < 0.27) {
          glow(x * w, y, 7, '#f5934370')
          ctx.fillStyle = '#ffe0a7'
          ctx.fillRect(x * w, y, 1.6, 1.6)
        }
      }
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'source-over'
    const shade = ctx.createRadialGradient(w * 0.5, h * 0.49, 0, w * 0.5, h * 0.49, w * 0.48)
    shade.addColorStop(0, '#050505fd')
    shade.addColorStop(narrow ? 0.68 : 0.46, '#050505b0')
    shade.addColorStop(1, '#05050500')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
  }
  paint(0)
  return () => cancelAnimationFrame(id)
}
