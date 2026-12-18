import * as T from 'three'
import type { Frame, Score } from '../types'
import {
  Hall,
  V,
  pi,
  tau,
  smooth,
  copper,
  silver,
  gold,
  iron,
  lacquer,
  ceramic,
  glow,
  rng,
} from './hallLight.ts'
import type { Finish, XYZ } from './hallLight.ts'

import { keyFor, upper, keys, pitchX, radius, floor, gravity, contact, arc, choreography } from './worldEvents.ts'

export function musicMachine() {
  const h = new Hall(false)
  const housing = h.group()
  const rotating: { obj: T.Object3D; speed: number }[] = []
  const pendulums: T.Object3D[] = []
  const liftSteps: T.Object3D[] = []
  const tracks: { curve: T.CatmullRomCurve3; node: T.Object3D }[] = []
  // Fresnel rim of tubular glass leaves the falling feed beads visible.
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { fade: h.uniforms.fracture },
    vertexShader: `varying vec3 N,V;
  void main(){
   N=normalMatrix*normal;
   vec4 eye=modelViewMatrix*vec4(position,1.);
   V=-eye.xyz;
   gl_Position=projectionMatrix*eye;
  }`,
    fragmentShader: `varying vec3 N,V; uniform float fade;
  void main(){
   float fr=pow(1.-abs(dot(normalize(N),normalize(V))),2.);
   float key=pow(max(0.,dot(reflect(-normalize(V),normalize(N)),normalize(vec3(.32,.6,-1.)))),45.);
   gl_FragColor=vec4(.51+key,.77+key,.94,(.064+.58*fr+key*.78)*(1.-smoothstep(0.,.4,fade)));
  }`,
  })
  const amber: Finish = [0xff8700, 0.35, 1]
  const random = rng(132)
  function gear(pos: XYZ, r: number, teeth: number, speed: number, m: Finish) {
    const hub = h.group(housing, pos, true)
    hub.scale.setScalar(r)
    rotating.push({ obj: hub, speed })
    function ring(radius: number, z: number, material: Finish, shape: 'rim' | 'band' | 'fine' = 'rim') {
      h.part(hub, shape, material, [0, 0, z], [radius, radius, radius])
    }
    ring(0.9, 0, m, 'band')
    ring(0.86, 0.058, gold)
    ring(0.951, 0.045, m)
    ring(0.77, 0.006, copper)
    ring(0.32, 0, m, 'band')
    for (let i = 0; i < teeth; i++) {
      const a = (i * tau) / teeth,
        x = Math.cos(a),
        y = Math.sin(a)
      h.part(hub, 'box', m, [x * 0.974, y * 0.974, 0], [0.11, 3.26 / teeth, 0.123], [0, 0, a])
      if (!(i % 2)) h.part(hub, 'box', glow, [x * 0.815, y * 0.815, 0.031], [0.045, 0.008, 0.014], [0, 0, a])
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4,
        x = Math.cos(a),
        y = Math.sin(a)
      h.part(hub, 'bevel', m, [x * 0.51, y * 0.51, 0], [0.7, 0.113, 0.091], [0, 0, a])
      h.part(hub, 'box', iron, [x * 0.56, y * 0.56, 0.046], [0.32, 0.039, 0.006], [0, 0, a])
      h.part(hub, 'bead', silver, [x * 0.83, y * 0.83, 0.067], [0.026, 0.026, 0.026])
    }
    for (const [size, len, z, material] of [
      [0.26, 0.25, 0, m],
      [0.2, 0.27, 0.06, iron],
      [0.16, 0.28, 0.1, gold],
      [0.118, 0.3, 0.13, silver],
    ] as const)
      h.part(hub, 'barrel', material, [0, 0, z], [size, len, size], [pi / 2, 0, 0])
    ring(0.18, 0.219, glow)
    return hub
  }
  function flue(x: number, y: number, z: number, w: number, m: Finish, parent = housing) {
    h.part(parent, 'barrel', m, [x, y / 2, z], [w, y, w])
    h.part(parent, 'barrel', iron, [x, y + 0.003, z], [w * 0.84, 0.013, w * 0.84])
    for (const yy of [y - 0.04, y - 0.39, 0.32])
      h.part(parent, 'barrel', gold, [x, yy, z], [w * 1.12, 0.081, w * 1.12])
    h.part(parent, 'box', iron, [x, y - 0.23, z + w], [w * 1.2, 0.132, 0.024])
  }
  // Tiered case and graduated organ pipes
  for (let i = -21; i <= 21; i++) {
    const hi = 4.95 + Math.cos(i * 0.298) * 1.4 + Math.abs(i) * 0.09
    flue(i * 0.42, hi, -3.8, 0.199, i % 3 ? silver : copper)
  }
  for (const s of [-1, 1]) {
    const wall = h.group(housing, [s * 5.75, 0, -1.75])
    wall.rotation.y = -s * 0.93
    for (let i = 0; i < 9; i++)
      flue(s * i * 0.49, 6.5 - 2 * Math.sin(i * 0.45), 0, 0.207, i % 3 ? gold : copper, wall)
    for (let i = 0; i < 12; i++) {
      const x = s * (2 + i * 0.3)
      const y = 4.55 + Math.sin(0.5 * i) * 0.52
      h.rod(housing, [x, 0.52, -2.8], [x, y, -2.8], 0.012, gold)
      h.part(housing, 'bead', glow, [x, y, -2.8], [0.043, 0.043, 0.043])
    }
    for (let i = 0; i < 3; i++) {
      const m = i === 0 ? copper : i === 1 ? gold : silver
      const y = 3.95 - i * 0.26
      const rail: XYZ[] = [
        [s * 8, y + 1, 3],
        [s * 6, y, 1.9],
        [s * 4.9, y, 0.1],
        [s * 4, y - 0.4, -0.2],
        [s * 3.8, y - 1.5, 0.35],
        [s * 4.7, y - 1.9, 0.43],
        [s * 6.4, y - 2.42, 1],
        [s * 6.8, 0.13, 2.7],
      ]
      h.tube(housing, 'pipe' + s + i, rail, 0.086, m)
    }
    // A continuous escalator carries pearls back into the instrument.
    const curve = new T.CatmullRomCurve3([
      new V(s * 5.52, 3.86, 0.93),
      new V(s * 4.36, 3.72, 1.21),
      new V(s * 3.41, 2.84, 1.04),
      new V(s * 3.72, 2.08, 0.79),
      new V(s * 4.52, 1.35, 1.03),
      new V(s * 4.65, 0.63, 1.31),
    ])
    const channel = new T.Mesh(new T.TubeGeometry(curve, 66, 0.202, 12), glass)
    h.scene.add(channel)
    const pearl = h.group(housing, [0, 0, 0], true)
    h.part(pearl, 'bead', silver, [0, 0, 0], [0.131, 0.131, 0.131])
    tracks.push({ curve, node: pearl })
    for (let i = 0; i <= 6; i++) {
      const at = curve.getPointAt(i / 6)
      const collar = h.part(housing, 'band', gold, at.toArray(), [0.213, 0.213, 0.213])
      collar.quaternion.setFromUnitVectors(new V(0, 0, 1), curve.getTangentAt(i / 6))
    }
    const lift = h.group(housing, [s * 5.52, 0.0, 0.61])
    for (const dx of [-0.23, 0.23]) h.part(lift, 'box', iron, [dx, 1.97, 0], [0.136, 4.12, 0.103])
    for (const yy of [0.22, 3.9]) gear([s * 5.52, yy, 0.54], 0.43, 17, s * 1.25, copper)
    for (let i = 0; i < 6; i++) {
      const step = h.group(lift, [0, 0, 0.13], true)
      h.part(step, 'bevel', gold, [0, 0, 0], [0.6, 0.057, 0.27])
      h.part(step, 'bead', silver, [0, 0.16, 0], [0.14, 0.14, 0.14])
      liftSteps.push(step)
    }
  }
  for (const [y, w, d, m] of [
    [-0.73, 12, 4, lacquer],
    [-0.31, 11.7, 3.78, gold],
    [-0.23, 11.62, 3.68, iron],
    [0.012, 11.59, 3.54, lacquer],
    [0.23, 11.57, 3.5, copper],
  ] as const) {
    h.part(housing, 'bevel', m, [0, y, 0.44], [w, m === lacquer ? 0.55 : 0.11, d])
  }
  h.part(housing, 'box', lacquer, [0, -3.55, 0.06], [11.28, 5.74, 3.22])
  for (let i = -5; i <= 5; i++) {
    h.part(housing, 'barrel', gold, [i, -1.6, 1.98], [0.14, 2.41, 0.14])
    h.part(housing, 'barrel', copper, [i, -0.83, 1.98], [0.22, 0.42, 0.22])
  }
  // Clock face, ratchet and paired escapement
  const clock = h.group(housing, [0, 3.12, -1.82])
  h.part(clock, 'barrel', iron, [0, 0, -0.26], [2.67, 0.31, 2.67], [pi / 2, 0, 0])
  for (const r of [2.11, 2.18, 2.52, 2.6, 2.72])
    h.part(clock, r === 2.6 ? 'rim' : 'fine', r === 2.52 ? glow : gold, [0, 0, 0], [r, r, r])
  for (let i = 0; i < 120; i++) {
    const a = (i * tau) / 120,
      w = i % 5 ? 0.1 : 0.202
    h.part(
      clock,
      'box',
      i % 5 ? gold : ceramic,
      [2.35 * Math.cos(a), 2.35 * Math.sin(a), 0],
      [w, 0.032, 0.064],
      [0, 0, a],
    )
  }
  const drive = 72 * 0.123
  gear([0, 3.12, -1.47], 2.07, 72, drive / 72, gold)
  gear([0, 3.12, -1.08], 1.13, 48, -0.22, copper)
  for (const s of [-1, 1]) {
    gear([s * 2.91, 2.58, -1.41], 0.94, 32, -drive / 32, gold)
    gear([s * 3.72, 1.21, -1.42], 0.69, 24, drive / 24, copper)
    gear([s * 4.65, 2.82, -1.46], 0.88, 28, drive / 28, copper)
    gear([s * 3.71, 3.98, -1.45], 0.67, 22, drive / 22, silver)
    gear([s * 3.52, -0.95, 2.64], 0.93, 36, -0.276, gold)
    const pend = h.group(housing, [s * 2.76, 4.85, -0.6], true)
    h.rod(pend, [0, 0, 0], [0, -2.83, 0], 0.038, gold)
    h.part(pend, 'sphere', gold, [0, -2.78, 0], [0.27, 0.33, 0.27])
    h.part(pend, 'bead', silver, [0, 0, 0], [0.165, 0.165, 0.165])
    pendulums.push(pend)
    const arm = h.group(housing, [s * 0.65, 3.15, -0.54], true)
    h.rod(arm, [0, -0.6, 0], [0, 1.4, 0], 0.078, gold)
    h.rod(arm, [0, 1.4, 0], [s * 0.31, 1.52, 0], 0.067, copper)
    h.part(arm, 'bead', gold, [0, 0, 0], [0.14, 0.14, 0.14])
    pendulums.push(arm)
  }
  const pend = h.group(housing, [0, 3.12, -0.415], true)
  pendulums.push(pend)
  h.part(pend, 'sphere', amber, [0, 0, 0], [0.19, 0.19, 0.19])
  h.spark(pend, [0, 0, 0.2], 2.48)
  for (const dx of [-0.095, 0.095]) h.rod(pend, [dx, 0, 0], [dx, -1.63, 0], 0.035, gold)
  h.part(pend, 'barrel', gold, [0, -1.64, 0], [0.365, 0.116, 0.365], [pi / 2, 0, 0])
  h.part(pend, 'barrel', copper, [0, -1.64, 0.078], [0.292, 0.067, 0.292], [pi / 2, 0, 0])
  h.part(pend, 'rim', glow, [0, -1.64, 0.12], [0.224, 0.224, 0.224])
  // Feed trough, horizontal rails, tuned strings and damped hammer assembly
  const roller = h.group(housing, [0, 0.845, 0.14], true)
  h.part(roller, 'barrel', copper, [0, 0, 0], [0.26, 9.49, 0.26], [0, 0, pi / 2])
  h.rod(housing, [-4.83, 0.53, 1.91], [4.83, 0.53, 1.91], 0.056, gold)
  // The launch rail runs from a split gate over a toothed transfer wheel.
  const path = new T.CatmullRomCurve3([
    new V(-5.23, 4.5, 1.56),
    new V(-4.61, 4.44, 1.68),
    new V(-3.78, 4.18, 1.84),
    new V(-3.11, 3.72, 1.62),
    new V(-2.62, 3.38, 1.32),
    new V(-1.87, 3.28, 1.21),
  ])
  const gate = h.group(housing, [-5.02, 4.31, 1.62], true)
  h.rod(gate, [0, 0, 0], [0, 0.38, 0], 0.036, gold)
  h.part(gate, 'barrel', silver, [0, 0.34, 0], [0.051, 0.4, 0.051], [pi / 2, 0, 0])
  const wheel = gear([-2.33, 2.712, 1.26], 0.45, 18, 0, gold)
  for (const side of [-1, 1]) {
    const rail = path.getPoints(40).map((v): XYZ => [v.x, v.y - 0.147, v.z + side * 0.112])
    h.tube(housing, 'rail' + side, rail, 0.028, side < 0 ? gold : silver, 72)
    for (const i of [0, 11, 23, 37]) {
      const [x, y, z] = rail[i]
      h.rod(housing, [x, y, z], [x, y, -1.75], 0.03, copper)
      h.part(housing, 'bead', gold, [x, y, z], [0.048, 0.048, 0.048])
    }
    // Endless narrow bands run around the upper and lower lift pulleys.
    for (const edge of [-1, 1])
      h.rod(
        housing,
        [side * 5.52 + edge * 0.41, 0.22, 0.54],
        [side * 5.52 + edge * 0.41, 3.9, 0.54],
        0.048,
        iron,
        'box',
      )
  }
  h.rod(housing, [-2.33, 2.712, -1.85], [-2.33, 2.712, 1.45], 0.078, iron)
  const release = path.getPointAt(1),
    pathLength = path.getLength()
  const pads = Array.from({ length: keys }, (_, k) => {
    const x = pitchX(k),
      length = 1.44 - 0.024 * k
    const bar = h.group(housing, [x, floor - 0.088, 1.15], true)
    const black = [1, 3, 6, 8, 10].includes(k % 12)
    h.part(bar, 'bevel', black ? iron : ceramic, [0, 0, 0], [0.452, 0.176, length])
    const plate = h.part(bar, 'bevel', black ? copper : gold, [0, 0.083, 0], [0.383, 0.047, length * 0.72])
    h.part(bar, 'bead', silver, [0, 0.116, length * 0.286], [0.044, 0.02, 0.044])
    h.part(bar, 'bead', silver, [0, 0.116, -length * 0.286], [0.044, 0.02, 0.044])
    const ray = h.spark(bar, [0, 0.168, 0.05], 1.7, 0xff8125, 0.01)
    const hammer = h.group(housing, [x, 0.763, 0.22], true)
    h.rod(hammer, [0, 0, 0], [0, 0.63, 0.16], 0.044, gold)
    h.part(hammer, 'bevel', ceramic, [0, 0.58, 0.16], [0.27, 0.24, 0.19])
    h.part(hammer, 'bevel', lacquer, [0, 0.58, 0.055], [0.29, 0.29, 0.101])
    h.part(hammer, 'barrel', silver, [0, 0, 0], [0.11, 0.3, 0.11], [0, 0, pi / 2])
    for (const dx of [-0.1, 0.1])
      h.part(roller, 'barrel', gold, [x + dx, 0, 0], [0.278, 0.062, 0.278], [0, 0, pi / 2])
    const a = k * 0.9
    h.part(
      roller,
      'bevel',
      silver,
      [x, Math.sin(a) * 0.261, Math.cos(a) * 0.261],
      [0.082, 0.152, 0.128],
      [a, 0, 0],
    )
    const string = h.group(housing, [x, 0.983, -0.14], true)
    h.rod(string, [0, 0, 0], [0, 0.72 + length * 0.5, 0], 0.008, silver)
    h.part(string, 'bead', glow, [0, 0.72 + length * 0.5, 0], [0.025, 0.025, 0.025])
    // Each resonator has a sliding spring and brass bell.
    h.part(housing, 'barrel', gold, [x, -0.796, 2.38], [0.115, 1.65, 0.115])
    h.part(housing, 'barrel', silver, [x, -0.788, 2.38], [0.156, 0.145, 0.156])
    const spring = h.group(housing, [x, -0.17, 2.38], true)
    h.tube(
      spring,
      'spring',
      Array.from({ length: 57 }, (_, i) => [
        0.155 * Math.cos((i * pi) / 4),
        -i * 0.01,
        0.155 * Math.sin((i * pi) / 4),
      ]),
      0.013,
      silver,
      60,
    )
    return { bar, plate, hammer, ray, string, spring }
  })
  const marble = h.group(housing, [0, 0, 0], true)
  const wake = Array.from({ length: 20 }, (_, i) => {
    const p = h.group(housing, [0, 0, 0], true)
    const size = 0.033 * (1 - i / 21)
    h.part(p, 'box', [0x5eeeff, 0.24, 4], [0, 0, 0], [size, size, size])
    return p
  })
  h.part(marble, 'sphere', [0x51b1e3, 1, 0.11], [0, 0, 0], [radius, radius, radius])
  h.part(marble, 'rim', [0xcbfbff, 0.6, 2], [0, 0, 0], [radius, radius, radius], [1.05, 0.4, 0])
  for (const side of [-1, 1])
    h.part(marble, 'fine', gold, [0, side * 0.014, 0], [radius, radius, radius], [1.05, 0.4, 0])
  h.spark(marble, [0, 0, 0], 0.88, 0x65f3ff, 0.52)
  h.spark(marble, [0, 0, 0], 1.47, 0x19ceff, 0.35)
  const dust = Array.from({ length: 315 }, () => {
    const o = h.group(housing, [random() * 17 - 8.5, random() * 7 - 0.5, random() * 8 - 3], true)
    const r = 0.006 + random() * 0.011
    h.part(o, 'box', glow, [0, 0, 0], [r, r, r])
    return { o, p: o.position.clone(), offset: random() * tau }
  })
  for (const side of [-1, 1]) {
    h.spark(housing, [side * 3.54, 4.18, -1.19], 7.5, 0xff9c45, 0.64)
    h.spark(housing, [side * 2.87, 2.58, -1.06], 2.43, 0xdab273, 0.54)
    h.spark(housing, [side * 4.57, 1.42, 0.5], 5.1, 0x51a1ff, 0.38)
  }
  h.spark(housing, [0, 5.48, -1.29], 6.64, 0xffb646, 0.7)
  h.finish()
  let score: Score | undefined
  let events: ReturnType<typeof choreography>
  const target = new V(),
    base = new V()
  function update(f: Frame) {
    if (f.score !== score) {
      score = f.score
      events = choreography(score)
    }
    const t = f.t,
      slow = t * (0.15 + 0.85 * f.motion)
    const { lead, leadTimes, keyTimes, hero } = events
    const after = upper(leadTimes, t)
    const j = leadTimes[after - 1] === t ? after - 1 : after,
      prev = lead[j - 1],
      next = lead[j]
    const mechanical = f.opts?.mechanical ?? 1
    const g = gravity * (f.opts?.gravity ?? 1)
    const end = next?.t ?? t + 1
    const start = Math.max(prev?.t ?? end - 1, end - 1.45)
    const duration = end - start
    const x0 = pitchX(prev?.k ?? 8),
      x1 = pitchX(next?.k ?? prev?.k ?? 8)
    const impact = hero?.t ?? -1,
      launch = impact - 0.67,
      unlock = score.starts[2] + 0.72
    const rollingTime = Math.max(0.01, launch - unlock)
    const progress = (time: number) => Math.min(1, Math.max(0, (time - unlock) / rollingTime))
    const transfer = progress(t)
    gate.rotation.x = -smooth((t - unlock + 0.1) / 0.16) * 1.92
    const onRail = hero && t <= launch
    function position(time: number, out: T.Vector3) {
      if (hero && time <= impact) {
        if (time <= launch) {
          const u = progress(time)
          path.getPointAt(u * u, out)
          return (2 * u * pathLength) / rollingTime
        }
        const age = time - launch
        const dx = (pitchX(hero.k) - release.x) / 0.67,
          dz = (1.15 - release.z) / 0.67
        const dy = (contact - release.y) / 0.67 + 0.5 * g * 0.67
        out.set(release.x + dx * age, release.y + dy * age - 0.5 * g * age * age, release.z + dz * age)
        return Math.hypot(dx, dy - g * age, dz)
      }
      const p = arc(x0, x1, duration, time - start, g)
      out.set(p.x, next ? p.y : contact, 1.15)
      return next ? p.velocity : 0
    }
    const velocity = position(t, marble.position)
    marble.rotation.z = (-transfer * transfer * pathLength) / radius - Math.max(0, t - launch) * 1.43
    for (let i = 0; i < wake.length; i++) {
      position(t - (i + 1) * 0.013 * f.motion, wake[i].position)
      wake[i].scale.setScalar(f.motion)
    }
    for (let i = 0; i < tracks.length; i++) {
      const { curve, node } = tracks[i],
        phase = (slow * mechanical * 0.58 + i * 0.5) % 1
      curve.getPointAt(phase * phase, node.position)
      node.scale.setScalar(smooth(phase / 0.08) * smooth((1 - phase) / 0.09))
    }
    h.uniforms.marble.value.copy(marble.position)

    Object.assign(h.metrics, {
      velocity,
      acceleration: onRail ? (2 * pathLength) / (rollingTime * rollingTime) : g,
      distance: Math.hypot(x1 - marble.position.x, marble.position.y - contact, marble.position.z - 1.15),
      launchTime: next === hero && hero ? launch : start,
      noteId: next?.noteId ?? -1,
      scheduledNotes: events.scheduled,
      heroImpact: impact,
      railProgress: transfer * transfer,
      heroX: marble.position.x,
      heroY: marble.position.y,
      heroZ: marble.position.z,
      impactTime: next?.t ?? 0,
      eventId: next?.id ?? -1,
      key: next?.k ?? -1,
      spheres: 1 + liftSteps.length + tracks.length,
      mechanisms: rotating.length + pendulums.length + keys * 2,
    })
    const beat = upper(score.beats, t),
      bt = score.beats[beat - 1] ?? 0
    const cycle = beat + (t - bt) / Math.max(0.01, (score.beats[beat] ?? bt + 0.9) - bt)
    for (const { obj, speed } of rotating) obj.rotation.z = speed * (0.4 * slow + 0.6 * cycle) * mechanical
    wheel.rotation.z = -smooth((transfer - 0.74) / 0.26) * 1.88 - Math.max(0, t - launch) * mechanical
    for (let i = 0; i < pendulums.length; i++)
      pendulums[i].rotation.z =
        Math.sin(cycle * mechanical * pi + (i >= 2 ? pi : 0)) *
        (i === 4 ? 0.38 : i % 2 ? 0.12 : 0.21) *
        (0.24 + 0.76 * f.motion)
    roller.rotation.x = cycle * mechanical * 0.42
    let strikes = 0
    for (let k = 0; k < keys; k++) {
      const times = keyTimes[k],
        q = upper(times, t)
      const age = t - (times[q - 1] ?? -100)
      const approaching = events.voices[k][q]
      const stroke = approaching ? smooth((t - approaching.launch) / (approaching.t - approaching.launch)) : 0
      const strength = events.voices[k][q - 1]?.strength ?? 0
      if (age < 0.08) strikes++
      const impulse = Math.exp(-age * 9),
        ring = strength * Math.exp(-age * 4) * (0.35 + 0.65 * f.motion)
      const { bar, plate, hammer, ray, string, spring } = pads[k]
      bar.position.y =
        floor - 0.088 - impulse * strength * Math.sin((Math.min(1, age / 0.065) * pi) / 2) * 0.09
      plate.emission = ring * 2
      hammer.rotation.x = 0.12 + Math.max(stroke, impulse) * 1.39
      ray.emission = ring * 2.31
      string.rotation.z = ring * Math.sin(age * 58) * 0.034
      spring.scale.y = 1 - 0.4 * impulse
    }
    h.metrics.strikes = strikes
    for (let i = 0; i < liftSteps.length; i++)
      liftSteps[i].position.y = 0.31 + ((slow * mechanical * 0.62 + (i % 6) * 0.6) % 3.6)
    for (const { o, p, offset } of dust) {
      o.position.copy(p)
      o.position.y += Math.sin(offset + slow * 0.62) * 0.41
      o.position.x += Math.cos(offset + slow * 0.3) * 0.54
      o.scale.setScalar(
        (0.58 + 0.42 * Math.sin(offset + slow * 2)) * (1 + smooth((f.progress - 0.925) / 0.075) * 4),
      )
    }
    h.uniforms.fracture.value = smooth((f.progress - 0.962) / 0.038) * f.motion
    const wide = Math.min(1, f.aspect / 1.45)
    const close = smooth((Math.sin(f.local * 0.152 - 1.9) - 0.22) / 0.76) * f.motion
    target.set(0.36 * close, 1.95 - 0.79 * close, 0.19 + close)
    const azimuth = f.x * 1.18 + Math.sin(slow * 0.119) * 0.34 * f.motion
    let range = (10.4 - 4.37 * close * Math.min(1, f.aspect)) / Math.pow(wide, 0.62)
    if (f.follow) {
      target.copy(marble.position)
      range = 3.66 / Math.pow(wide, 0.32)
    } else if (f.target === 'gear') {
      target.set(0, 3.12, -0.96)
      range = 5.8 / Math.pow(wide, 0.45)
    } else if (f.target === 'hammer') {
      target.set(0, 0.87, 1.1)
      range = 3.65 / Math.pow(wide, 0.45)
    } else if (hero && t < impact + 2.8) {
      const focus = (1 - smooth((t - impact) / 2.8)) * f.motion
      target.lerp(marble.position, focus)
      const dolly = (1.32 + 2.92 * smooth((t - unlock) / rollingTime)) / Math.pow(wide, 0.36)
      range += (dolly - range) * focus
    }
    const elevation = 0.184 + 0.075 * Math.sin(slow * 0.14) * f.motion + 0.268 * close + 0.46 * f.y
    range /= f.zoom
    base
      .set(
        Math.sin(azimuth) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(azimuth) * Math.cos(elevation),
      )
      .multiplyScalar(range)
    h.camera.position.copy(target).add(base)
    h.camera.position.y = Math.max(0.1, h.camera.position.y)
    h.camera.lookAt(target)
    h.render(f)
  }
  const anchor=(midi:number)=>new V(pitchX(keyFor(midi)),floor+.025,1.15)
  return { anchor,scene: h.scene, camera: h.camera, update, metrics: h.metrics, dispose: () => h.dispose() }
}
