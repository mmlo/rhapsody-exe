import { clamp, pi, tau, copper, gold, iron, glow, silver } from '../scenes/hallLight.ts'
import type { Finish } from '../scenes/hallLight.ts'
import { Bench, V, mount, walnut, dark, scarlet, cyan } from './worldBench'

const enamel: Finish = [0x1f4448, 0.46, 0]
const ivory: Finish = [0xffdfab, 0.32, 0.08]
const angle = (hz: number) => ((hz - 725) / 950) * 1.46 * pi
function scale(ctx: CanvasRenderingContext2D) {
  const c = ctx
  c.fillStyle = '#091617'
  c.fillRect(0, 0, 512, 512)
  c.translate(256, 256)
  c.lineWidth = 2
  for (const r of [162, 166, 225, 234]) {
    c.strokeStyle = '#ae8654'
    c.beginPath()
    c.arc(0, 0, r, -1.23 * pi, 0.23 * pi)
    c.stroke()
  }
  for (let hz = 250; hz <= 1200; hz += 5) {
    c.save()
    c.rotate(angle(hz))
    const major = hz % 50 === 0
    c.fillStyle = hz === 600 ? '#89fff6' : major ? '#ffe1a8' : '#ac8d5e'
    c.fillRect(major ? -2 : -1, -222, major ? 4 : 2, major ? 22 : hz % 25 === 0 ? 15 : 8)
    if (major) {
      c.font = 'bold 17px monospace'
      c.textAlign = 'center'
      c.fillText('' + hz, 0, -177)
    }
    c.restore()
  }
  c.fillStyle = '#ffdc94'
  c.font = 'bold 22px monospace'
  c.textAlign = 'center'
  c.fillText('Hz', 0, 198)
}

export function radio() {
  const h = new Bench(),
    base = h.root
  const target = new V(0, 2.36, 0.65)
  // Walnut cheeks, dovetailed rails, two side handles and a shortwave loop.
  h.part(base, 'bevel', enamel, [0, 2.26, -0.32], [7.68, 3.92, 2.15])
  h.part(base, 'bevel', iron, [0, 2.26, 0.72], [7.47, 3.77, 0.18])
  h.part(base, 'bevel', enamel, [0, 2.26, 0.81], [7.37, 3.63, 0.11])
  h.desk(0x814720, 0x51ffff)
  for (const side of [-1, 1]) {
    const x = 3.81 * side
    h.part(base, 'bevel', walnut, [x, 2.23, -0.21], [0.34, 4.08, 2.43])
    h.part(base, 'bevel', gold, [x - side * 0.16, 2.28, 0.875], [0.035, 3.97, 0.08])
    h.tube(
      base,
      'handle' + side,
      [
        [x, 1, 0.95],
        [x, 1.08, 1.34],
        [x, 1.35, 1.47],
        [x, 3.17, 1.47],
        [x, 3.45, 1.34],
        [x, 3.54, 0.95],
      ],
      0.071,
      silver,
    )
    for (const y of [1, 3.54]) h.drum(base, [x, y, 1.04], 0.118, 0.148, gold)
    for (const y of [0.66, 3.84]) h.bolt(base, [3.51 * side, y, 0.875], 0.071)
    for (const z of [0.5, -0.87]) h.drum(base, [3.18 * side, 0.26, z], 0.21, 0.2, dark, 'y')
    for (let j = 0; j < 24; j++)
      h.part(base, 'box', dark, [side * (0.13 + 0.13 * j), 4.223, -0.43], [0.064, 0.015, 1.21])
    h.rod(base, [side * 2.49, 4.18, -0.86], [side * 3.42, 5.53, -0.86], 0.021, silver)
    h.drum(base, [side * 2.52, 4.23, -0.85], 0.135, 0.25, copper, 'y')
  }
  for (const r of [1.67, 1.75, 1.83]) h.ring(base, [0, 3.55, -1.25], r, copper, 'fine')
  // The engraved scale is stationary, the knurled outer ring drives a physical pointer.
  const x = 1.91,
    y = 2.64
  h.part(base, 'bevel', iron, [x, y, 0.9], [2.86, 2.87, 0.165])
  const dial = h.panel(512, 512, [x, y, 0.99], [2.72, 2.72, 1])
  scale(dial.ctx)
  h.ring(base, [x, y, 1.012], 1.33, gold)
  h.ring(base, [x, y, 1.034], 1.286, silver, 'fine')
  h.ring(base, [x, y, 1.04], 0.788, copper, 'band')
  const rotor = h.group(base, [x, y, 1.03], true)
  h.drum(rotor, [0, 0, 0.19], 0.667, 0.35, dark)
  h.drum(rotor, [0, 0, 0.375], 0.579, 0.05, iron)
  h.drum(rotor, [0, 0, 0.401], 0.34, 0.05, copper)
  for (const r of [0.324, 0.372, 0.538, 0.568]) h.ring(rotor, [0, 0, 0.416], r, gold, 'fine')
  for (let j = 0; j < 72; j++) {
    const a = (j * tau) / 72
    h.part(
      rotor,
      'box',
      j % 6 ? iron : silver,
      [0.658 * Math.cos(a), 0.658 * Math.sin(a), 0.194],
      [0.032, 0.023, 0.336],
      [0, 0, a],
    )
  }
  h.part(rotor, 'box', scarlet, [0, 0.89, 0.041], [0.037, 0.76, 0.055])
  h.part(rotor, 'box', glow, [0, 0.464, 0.405], [0.024, 0.208, 0.02])
  h.drum(rotor, [0, -0.445, 0.475], 0.069, 0.155, silver)
  // Recessed waterfall scope. Avoid scrolling stale bins across a seek.
  const sx = -1.56
  for (let i = 0; i < 3; i++)
    h.part(
      base,
      'bevel',
      [iron, copper, dark][i],
      [sx, y, 0.934 + i * 0.037],
      [3.82 - 0.13 * i, 2.74 - 0.13 * i, 0.151],
    )
  const crt = h.panel(720, 480, [sx, y, 1.089], [3.446, 2.3, 1])
  const waterfall = h.panel(256, 64, [sx, 2.245, 1.092], [3.198, 0.569, 1])
  const wc = waterfall.ctx
  wc.fillStyle = '#032025'
  wc.fillRect(0, 0, 256, 64)
  const row = wc.createImageData(256, 1)
  const c = crt.ctx
  const meter = h.panel(360, 96, [-2.52, 0.914, 0.891], [1.67, 0.453, 1])
  const ctx = meter.ctx
  ctx.fillStyle = '#ffcf7c'
  ctx.fillRect(0, 0, 360, 96)
  ctx.textAlign = 'center'
  ctx.font = 'bold 18px monospace'
  for (let j = 0; j <= 40; j++) {
    ctx.fillStyle = j > 32 ? '#b72f06' : '#4d2918'
    ctx.fillRect(17 + j * 8, 32, j % 4 ? 2 : 4, j % 4 ? 10 : 24)
    if (j % 8 === 0) ctx.fillText(String(j / 4), 19 + j * 8, 25)
  }
  ctx.fillText('S · RX', 180, 83)
  const needle = h.group(base, [-2.52, 0.69, 0.912], true)
  h.part(needle, 'box', iron, [0, 0.195, 0], [0.021, 0.41, 0.014])
  const lamps = Array.from({ length: 9 }, (_, j) => {
    const x = -1.274 + 0.409 * j
    const socket = h.group(base, [x, 0.889, 0.902], true)
    h.drum(socket, [0, 0, 0.055], 0.14, 0.122, iron)
    h.ring(socket, [0, 0, 0.13], 0.132, silver, 'band')
    const lens = h.part(socket, 'bead', j > 5 ? cyan : glow, [0, 0, 0.143], [0.085, 0.085, 0.084])
    const bloom = h.spark(socket, [0, 0, 0.238], 0.718, j > 5 ? 0x42ffff : 0xffad50, 0.05)
    return { lens, bloom }
  })
  const toggles = Array.from({ length: 3 }, (_, i) => {
    const x = 2.51 + i * 0.364
    h.drum(base, [x, 0.906, 0.942], 0.104, 0.17, gold)
    const lever = h.group(base, [x, 0.906, 1.034], true)
    h.drum(lever, [0, 0, 0.147], 0.041, 0.309, silver)
    h.drum(lever, [0, 0, 0.321], 0.064, 0.137, ivory)
    return lever
  })
  let stamp = -1,
    screenStamp = -1
  return mount(h, (f, d) => {
    rotor.rotation.z = -angle(d.tune)
    needle.rotation.z = 0.914 - 1.82 * d.strength
    lamps.forEach(({ lens, bloom }, i) => {
      const v = clamp(d.strength * 9 - i)
      lens.emission = v * 2.1
      bloom.emission = 0.53 * v
    })
    toggles.forEach((toggle, i) => (toggle.rotation.x = d.strength > (i + 1) * 0.235 ? -0.51 : 0.51))
    const elapsed = d.clockTime ?? f.local
    const stampNow = Math.floor(f.t * 24)
    if (stampNow !== stamp) {
      if (stampNow < stamp || stampNow - stamp > 5) wc.fillRect(0, 0, 256, 64)
      stamp = stampNow
      const bins = d.spectrum
      for (let i = 0; i < 256; i++) {
        const k = Math.floor((i / 255) ** 1.6 * ((bins?.length ?? 1) - 1)),
          v = (bins?.[k] ?? 0) / 255
        row.data.set([4 + v ** 3 * 240, 22 + v * 250, 28 + v * 200, 255], 4 * i)
      }
      wc.drawImage(wc.canvas, 0, 1)
      wc.putImageData(row, 0, 0)
      waterfall.texture.needsUpdate = true
    }
    if (stampNow === screenStamp) {
      h.cameraRig(f, target, 9.43, -0.137 + Math.sin(f.t * 0.25) * 0.098 * f.motion, 0.132, 38)
      return
    }
    screenStamp = stampNow
    c.fillStyle = '#031418'
    c.fillRect(0, 0, 720, 480)
    c.fillStyle = '#8dfdf8'
    c.textAlign = 'left'
    c.font = 'bold 30px monospace'
    c.fillText('RX · 1975', 26, 47)
    c.textAlign = 'right'
    c.fillText(d.tune.toFixed(1) + ' Hz', 694, 47)
    c.fillStyle = '#134d54'
    for (let i = 0; i <= 14; i++) c.fillRect(26 + i * 47.7, 72, 1, 162)
    for (let j = 0; j < 6; j++) c.fillRect(26, 72 + j * 32, 668, 1)
    c.strokeStyle = '#a0ffff'
    c.shadowColor = '#32eee9'
    c.shadowBlur = 7
    c.lineWidth = 3.3
    c.beginPath()
    const wave = d.waveform
    for (let i = 0; i < 668; i++) c.lineTo(26 + i, 152 - 78 * Math.tanh((wave?.[i] ?? 0) * 4.4))
    c.stroke()
    c.shadowBlur = 0
    c.font = 'bold 28px monospace'
    c.textAlign = 'left'
    c.fillStyle = '#ffdb97'
    const message =
      d.decoded ||
      (elapsed < 1.9
        ? d.pt
          ? 'SINAL DESCONHECIDO'
          : 'UNKNOWN TRANSMISSION'
        : elapsed < 3.4
          ? d.pt
            ? 'ORIGEM  1975'
            : 'ORIGIN  1975'
          : d.pt
            ? 'DECODIFICANDO…'
            : 'DECODING…')
    c.fillText(message, 26, 438, 665)
    c.fillStyle = '#060c0e55'
    for (let i = 0; i < 480; i += 4) c.fillRect(0, i, 720, 1)
    crt.texture.needsUpdate = true
    h.cameraRig(f, target, 9.43, -0.137 + Math.sin(f.t * 0.25) * 0.098 * f.motion, 0.132, 38)
  })
}
