import { PlaneGeometry } from 'three'
import { silver, gold, iron, glow, ceramic, clamp } from '../scenes/hallLight.ts'
import type { Finish } from '../scenes/hallLight.ts'
import { Bench, dark, scarlet, mount, V } from './worldBench'

const putty: Finish = [0xada18c, 0.12, 0],
  caseTop: Finish = [0xcdc5ab, 0.18, 0]
const green: Finish = [0x59ffa7, 0.12, 1.7],
  board: Finish = [0x093934, 0.25, 0]
const traces: Finish = [0x69a676, 0.67, 0.19]

export function retro() {
  const h = new Bench(),
    base = h.root
  const target = new V(0.05, 2.12, 0.76)
  // CRT housing, contrast hood and green-coated display.
  h.desk(0x303a49, 0x52ff99)
  h.part(base, 'bevel', putty, [0, 0.49, 0], [7.42, 0.75, 3.09])
  h.part(base, 'bevel', dark, [0, 0.512, 1.547], [7.28, 0.558, 0.038])
  h.part(base, 'bevel', putty, [0, 0.513, 1.573], [7.19, 0.448, 0.038])
  for (let i = 0; i < 3; i++) {
    h.part(base, 'bevel', iron, [0.28 + 1.14 * i, 0.529, 1.601], [1.006, 0.126, 0.059])
    h.part(base, 'box', dark, [0.28 + 1.14 * i, 0.533, 1.634], [0.89, 0.046, 0.011])
    h.part(base, 'box', green, [0.61 + 1.14 * i, 0.36, 1.604], [0.123, 0.03, 0.019])
  }
  h.part(base, 'bevel', putty, [-1.056, 2.54, -0.12], [4.94, 3.53, 2.861])
  h.part(base, 'bevel', caseTop, [-1.056, 2.67, 1.27], [4.88, 3.252, 0.258])
  h.part(base, 'bevel', iron, [-1.056, 2.69, 1.412], [4.498, 2.927, 0.122])
  h.part(base, 'bevel', dark, [-1.056, 2.69, 1.481], [4.302, 2.797, 0.123])
  const panel = h.panel(768, 480, [-1.056, 2.694, 1.554], [4.131, 2.582, 1])
  const c = panel.ctx
  // Distort the CRT surface in depth, preserving the pixel positions on its face.
  const face = new PlaneGeometry(4.131, 2.582, 32, 24)
  const p = face.getAttribute('position')
  for (let i = 0; i < p.count; i++)
    p.setZ(i, 0.127 * (1 - (p.getX(i) / 2.066) ** 2) * (1 - (p.getY(i) / 1.291) ** 2))
  face.computeVertexNormals()
  panel.mesh.geometry.dispose()
  panel.mesh.geometry = face
  h.spark(base, [-1.056, 2.61, 1.75], 4.7, 0x31ff84, 0.075, 1.58)
  for (let j = 0; j < 29; j++)
    h.part(base, 'box', dark, [-2.97 + j * 0.138, 4.31, -0.48], [0.067, 0.014, 1.56])
  for (let i = 0; i < 3; i++) {
    h.part(base, 'box', [scarlet, glow, green][i], [-3 + i * 0.24, 0.539, 1.607], [0.204, 0.134, 0.022])
    h.drum(base, [0.374 + i * 0.281, 0.975, 1.352], 0.102, 0.171, iron)
    h.ring(base, [0.374 + i * 0.281, 0.975, 1.439], 0.074, silver)
  }
  // The adjacent programmable oscillator board is deliberately exposed.
  const bx = 2.552
  h.part(base, 'bevel', iron, [bx, 2.398, 0.793], [2.19, 3.16, 0.45])
  h.part(base, 'bevel', board, [bx, 2.398, 1.046], [2.11, 3.089, 0.081])
  for (const sign of [-1, 1]) {
    for (const y of [1.021, 3.781]) h.bolt(base, [bx + 0.9 * sign, y, 1.105])
    for (let i = 0; i < 14; i++) {
      const y = 1.871 + i * 0.088
      h.part(base, 'box', traces, [bx + sign * 0.661, y, 1.098], [0.57, 0.019, 0.009])
      h.part(base, 'box', silver, [bx + sign * 0.469, y, 1.181], [0.208, 0.043, 0.086])
      h.part(base, 'bead', gold, [bx + sign * 0.586, y, 1.116], [0.039, 0.031, 0.026])
      if (i % 2 === 0) h.drum(base, [bx + 0.813 * sign, y, 1.168], 0.066, 0.154, i % 4 ? silver : gold)
    }
    for (let i = 0; i < 7; i++) {
      const x = bx + sign * (0.09 + i * 0.126)
      h.part(base, 'box', traces, [x, 3.376, 1.096], [0.016, 0.549, 0.014])
      h.part(base, 'box', traces, [x, 1.552, 1.096], [0.016, 0.51, 0.014])
    }
  }
  h.part(base, 'bevel', dark, [bx, 2.442, 1.213], [0.827, 1.388, 0.21])
  h.part(base, 'bevel', iron, [bx, 2.442, 1.335], [0.669, 1.119, 0.041])
  const logo = h.panel(112, 144, [bx, 2.442, 1.365], [0.565, 0.736, 1])
  logo.ctx.fillStyle = '#161b18'
  logo.ctx.fillRect(0, 0, 112, 144)
  logo.ctx.fillStyle = '#e5cc92'
  logo.ctx.font = 'bold 41px monospace'
  logo.ctx.textAlign = 'center'
  logo.ctx.fillText('PSG', 56, 66)
  logo.ctx.font = '23px monospace'
  logo.ctx.fillText('R · 07', 56, 110)
  for (let i = 0; i < 3; i++) {
    const x = 1.639 + i * 0.217
    h.tube(
      base,
      'ribbon' + i,
      [
        [x, 3.6, 1.08],
        [x, 3.902, 1.334],
        [x - 0.58, 4.448, 0.75],
        [x - 1.034, 4.346, 0.255],
      ],
      0.051,
      [scarlet, gold, green][i],
    )
  }
  // The 16 LEDs on the physical board show the levels of allocated oscillators.
  const lamps = Array.from({ length: 16 }, (_, i) => {
    const x = bx - 0.782 + (i % 8) * 0.223
    const y = i < 8 ? 3.392 : 1.48
    const b = h.group(base, [x, y, 1.111], true)
    h.drum(b, [0, 0, 0.018], 0.096, 0.063, iron)
    const bulb = h.part(b, 'bead', i < 8 ? green : glow, [0, 0, 0.053], [0.057, 0.057, 0.08])
    const halo = h.spark(b, [0, 0, 0.13], 0.506, i < 8 ? 0x61ffa7 : 0xff9d27, 0.45)
    return { bulb, halo }
  })
  const keys = h.group(base, [-0.061, 0.205, 2.728])
  keys.rotation.x = 0.128
  h.part(keys, 'bevel', putty, [0, 0, 0], [6.053, 0.308, 2.027])
  h.part(keys, 'bevel', dark, [0, 0.164, 0], [5.843, 0.08, 1.865])
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 16; i++) {
      if (row === 4 && i > 3 && i < 12) continue
      const z = (row - 2) * 0.355
      const space = row === 4 && i === 3
      const x = space ? -0.18 : (i - 7.5) * 0.356
      const color = i === 15 && row === 2 ? scarlet : i < 1 || i > 13 || row === 0 ? iron : ceramic
      h.part(keys, 'bevel', color, [x, 0.24, z], [space ? 3.14 : 0.321, 0.194, 0.317])
      if (!space)
        h.part(
          keys,
          'box',
          color === iron ? ceramic : iron,
          [x - 0.039, 0.34, z - 0.034],
          [0.073, 0.009, 0.029],
        )
    }
  }
  let last = -1,
    priorBits = 0,
    priorLanguage = false
  const output = Array.from({ length: 16 }, () => 0)
  return mount(h, (f, d) => {
    const channels = d.instructions ?? []
    const clock = Math.floor(f.t * 30)
    if (last !== clock || priorBits !== d.bits || priorLanguage !== !!d.pt) {
      last = clock
      priorBits = d.bits
      priorLanguage = !!d.pt
      c.fillStyle = '#03251a'
      c.fillRect(0, 0, 768, 480)
      c.textAlign = 'left'
      c.font = 'bold 30px monospace'
      c.fillStyle = '#83ffab'
      c.shadowBlur = 7
      c.shadowColor = '#22ff89'
      c.fillText('RHAPSODY / PSG', 25, 49)
      c.textAlign = 'right'
      c.fillText(d.bits + ' BIT', 743, 49)
      c.shadowBlur = 0
      c.textAlign = 'left'
      c.fillRect(25, 67, 718, 2)
      c.font = '24px monospace'
      const message = d.pt ? 'OSCILADORES' : 'OSCILLATORS'
      c.fillText(message + '  ' + channels.length.toString().padStart(2, '0'), 25, 106)
      output.fill(0)
      for (const [i, instruction] of channels.entries()) {
        const val = Number(instruction.split(' V').at(-1)) || 0
        output[i] = val
        if (i < 5) c.fillText(instruction, 26, 153 + 34 * i, 714)
      }
      for (let i = 0; i < 16; i++) {
        c.fillStyle = output[i] ? '#78ff9b' : '#115939'
        c.fillRect(365 + i * 23, 87, 14, 19)
      }
      for (let i = 0; i < 16; i++) {
        for (let b = 0; b < 7; b++) {
          c.fillStyle = output[i] & (1 << b) ? '#b9ffba' : '#135638'
          c.fillRect(28 + i * 14, 331 + (6 - b) * 16, 10, 11)
        }
      }
      c.strokeStyle = '#83ffab'
      c.lineWidth = 3
      c.beginPath()
      for (let i = 0; i < 456; i++) c.lineTo(284 + i, 383 - 51 * Math.tanh((d.waveform?.[i] ?? 0) * 3))
      c.stroke()
      c.fillStyle = '#00090648'
      for (let i = 0; i < 480; i += 4) c.fillRect(0, i, 768, 1)
      const rims = c.createRadialGradient(384, 240, 175, 384, 240, 451)
      rims.addColorStop(0, '#00000000')
      rims.addColorStop(1, '#04160edf')
      c.fillStyle = rims
      c.fillRect(0, 0, 768, 480)
      panel.texture.needsUpdate = true
    }
    lamps.forEach(({ bulb, halo }, i) => {
      const level = clamp(output[i] / 100)
      bulb.emission = level * 3
      halo.emission = 0.67 * level
    })
    h.cameraRig(f, target, 10.31, 0.206 + 0.125 * Math.sin(f.t * 0.293) * f.motion, 0.214, 38)
  })
}
