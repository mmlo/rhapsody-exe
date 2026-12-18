import { Bench, V, mount, slice, lightPulse, walnut, dark, colors } from './worldBench'
import { pi, tau, smooth, clamp, gold, copper, silver, iron, glow, ceramic } from '../scenes/hallLight.ts'
import type { Strike } from './types'
const xFor = (i: number) => (i - 11.5) * 0.18
const contact = 0.84
const cy = 2.175
const radius = 1.075
const arc = tau / 4
const y = cy + radius * Math.cos(contact),
  z = radius * Math.sin(contact)

export function musicBox() {
  const h = new Bench(),
    base = h.root
  h.uniforms.light.value = 1.78
  // French-polished case, raised lid and concentric marquetry.
  for (const [height, width, depth, thickness, coat] of [
    [0.65, 7.47, 5.11, 0.38, walnut],
    [0.85, 7.36, 5, 0.08, gold],
    [0.95, 7.17, 4.81, 0.17, walnut],
    [1.04, 6.95, 4.64, 0.07, dark],
  ] as const)
    h.part(base, 'bevel', coat, [0, height, 0.24], [width, thickness, depth])
  const lid = h.group(base, [0, 1.48, -2.01])
  lid.rotation.x = -0.46
  for (const [i, m] of [walnut, gold, walnut, dark].entries())
    h.part(lid, 'bevel', m, [0, 2.13, 0.04 * i], [7.28 - 0.28 * i, 4.48 - 0.293 * i, 0.23 - 0.049 * i])
  for (const r of [0.49, 0.535, 0.82, 1.1, 1.56, 1.59]) h.ring(lid, [0, 2.1, 0.19], r, gold, 'fine')
  for (let i = 0; i < 20; i++) {
    const a = (tau * i) / 20
    const leaf = h.group(lid, [0.91 * Math.cos(a), 2.1 + 0.91 * Math.sin(a), 0.19])
    leaf.rotation.z = a
    h.part(leaf, 'rim', i % 2 ? copper : gold, [0, 0, 0], [0.59, 0.15, 0.23])
    h.part(leaf, 'bead', gold, [0.56, 0, 0], [0.05, 0.027, 0.013])
  }
  h.spark(lid, [0, 2.12, 0.4], 3.1, 0xff9d46, 0.42)
  for (const sign of [-1, 1]) {
    h.part(base, 'bevel', walnut, [sign * 3.47, 1.38, 0.21], [0.35, 0.88, 4.69])
    h.part(base, 'bevel', walnut, [0, 1.38, 0.21 + sign * 2.18], [6.68, 0.86, 0.26])
    h.part(base, 'bevel', gold, [0, 1.73, 0.21 + sign * 2.32], [6.85, 0.039, 0.025])
    for (const j of [-1, 1]) {
      h.part(base, 'bevel', gold, [sign * 3.43, 1.44, 0.24 + j * 2.14], [0.43, 0.89, 0.46])
      h.bolt(base, [sign * 3.43, 1.894, 0.24 + j * 2.14], 0.08, 'y')
    }
    h.drum(base, [sign * 2.28, 1.59, -1.91], 0.126, 1.55, gold, 'x')
    h.rod(base, [sign * 3.18, 1.62, -0.51], [sign * 3.18, 3.07, -2.53], 0.049, gold)
    h.part(base, 'bevel', copper, [sign * 2.53, 1.61, 0], [0.247, 1.25, 0.73])
    h.drum(base, [sign * 2.53, cy, 0], 0.45, 0.25, gold, 'x')
    h.drum(base, [sign * 2.53, cy, 0], 0.28, 0.29, iron, 'x')
  }
  const roller = h.group(base, [0, cy, 0], true)
  h.drum(roller, [0, 0, 0], 0.962, 4.52, [0xcc8437, 0.91, 0], 'x')
  h.drum(roller, [0, 0, 0], 0.15, 6.6, silver, 'x')
  for (let j = 0; j <= 24; j++)
    h.ring(roller, [(j - 12) * 0.18, 0, 0], 0.965, j % 4 ? copper : gold, 'fine', 'x')
  for (let j = 0; j < 36; j++) {
    const a = (j * tau) / 36
    h.part(
      roller,
      'box',
      j % 3 ? copper : gold,
      [0, 0.964 * Math.cos(a), 0.964 * Math.sin(a)],
      [4.41, 0.009, 0.013],
      [a, 0, 0],
    )
  }
  for (const side of [-1, 1]) {
    h.drum(roller, [side * 2.21, 0, 0], 1.01, 0.158, gold, 'x')
    for (const r of [0.31, 0.43, 0.87, 0.937]) h.ring(roller, [side * 2.305, 0, 0], r, copper, 'rim', 'x')
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16
      h.part(
        roller,
        'bead',
        silver,
        [side * 2.303, 0.72 * Math.cos(a), 0.72 * Math.sin(a)],
        [0.037, 0.037, 0.037],
      )
    }
  }
  const winding = h.gear(base, [-2.845, cy, 0], 0.79, 38)
  const idler = h.gear(base, [-2.845, 1.842, 1.157], 0.42, 20, copper)
  const governor = h.gear(base, [2.88, cy, 0], 0.85, 42)
  const key = h.group(base, [3.88, cy, 0], true)
  h.drum(key, [-0.29, 0, 0], 0.088, 0.91, gold, 'x')
  for (const i of [-1, 1]) {
    h.ring(key, [0, 0.246 * i, 0], 0.21, gold, 'band', 'x')
    h.ring(key, [0, 0.246 * i, 0], 0.18, gold, 'band', 'x')
  }
  // The tooth tips share the contact circle with the end of each pin.
  const rootY = 1.634,
    rootZ = 1.935
  h.part(base, 'bevel', iron, [0, rootY - 0.07, rootZ], [4.83, 0.28, 0.47])
  const teeth = Array.from({ length: 24 }, (_, j) => {
    const x = xFor(j)
    const tooth = h.group(base, [x, rootY, rootZ], true)
    const bar = h.rod(tooth, [0, 0, 0], [0, y - rootY, z - rootZ], 0.112, silver, 'box')
    bar.scale.z = 0.043
    const trim = h.rod(
      tooth,
      [0, 0, 0],
      [0, (y - rootY) * 0.52, (z - rootZ) * 0.52],
      0.024,
      j % 3 ? gold : copper,
      'box',
    )
    trim.scale.z = 0.055
    const lamp = h.spark(tooth, [0, y - rootY, z - rootZ], 0.72, 0xffb047, 0.01)
    h.bolt(base, [x, rootY + 0.085, rootZ], 0.044, 'y')
    return { bar, tooth, lamp }
  })
  const pins = Array.from({ length: 150 }, () => {
    const node = h.group(base, [0, cy, 0], true)
    h.drum(node, [0, 1.006, 0], 0.026, 0.132, iron, 'y')
    const point = h.part(node, 'bead', gold, [0, 1.056, 0], [0.042, 0.024, 0.042])
    return { node, point }
  })
  const target = new V()
  return mount(h, (f, data) => {
    const rotation = f.t * arc
    roller.rotation.x = rotation
    key.rotation.x = rotation
    for (const [gear, angle] of [
      [winding, rotation],
      [idler, (-rotation * 38) / 20],
      [governor, rotation],
    ] as const) {
      gear.rotation.set(angle, pi / 2, 0)
    }
    const window = slice(data.events, f.t, 2, 2)
    const recent: Strike[] = [],
      next: Strike[] = []
    let index = 0
    for (const e of window) {
      if (e.disabled) continue
      if (e.time <= f.t) recent[e.lane] = e
      else next[e.lane] ??= e
      if (index >= pins.length) continue
      const { node, point } = pins[index++]
      node.position.x = xFor(e.lane)
      node.scale.setScalar(1)
      node.rotation.x = contact + (f.t - e.time) * arc
      point.emission = e.id === data.hero?.id ? 1.85 : 0.17
    }
    for (let j = index; j < pins.length; j++) pins[j].node.scale.setScalar(0.00001)
    teeth.forEach(({ tooth, lamp, bar }, j) => {
      const e = recent[j]
      const age = f.t - (e?.time ?? -5),
        strength = lightPulse(age, (e?.velocity ?? 0) / 105)
      const before = (next[j]?.time ?? 10000) - f.t
      const lift = smooth(1 - before / 0.066)
      tooth.rotation.x = -0.038 * lift + 0.031 * strength * Math.cos(age * 141) * f.motion
      lamp.emission = 2.74 * strength
      bar.emission = 0.93 * strength + 0.09 * lift
    })
    target.set(0, 2.08, 0.28)
    const event = data.hero || window.find((e) => !e.disabled && e.time >= f.t)
    const focus = data.follow && event ? 1 : 0
    if (focus && event) target.set(xFor(event.lane), y - 0.28, z + 0.34)
    h.cameraRig(
      f,
      target,
      9.58 - 6.12 * focus,
      -0.32 + 0.087 * f.motion * Math.sin(f.t * 0.33),
      0.68 + 0.06 * focus,
      40,
    )
  })
}
