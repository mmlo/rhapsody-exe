import * as T from 'three'
import type { Strike } from './types'
import { Bench, mount, glowColor, dark, walnut, cyan, scarlet, lightPulse, slice, V } from './worldBench'
import { pi, tau, clamp, smooth, gold, silver, copper, glow, iron, ceramic } from '../scenes/hallLight.ts'
import type { XYZ } from '../scenes/hallLight.ts'

const xFor = (lane: number) => (lane - 8) * 0.44
const railTop = (lane: number) => 4.04 + Math.cos((lane - 8) * 0.28) * 0.63
const deck = 1.14
const ballR = 0.126

// A rolling distributor feeds a curved chute. Its tangent becomes vertical at
// the outlet. The last phase accelerates to the contact at Strike.time.
function path(lane: number, u: number) {
  const x = xFor(lane),
    top = railTop(lane)
  return new V(x * (0.85 + 0.15 * smooth(u)), top - 0.36 * u - 0.71 * u * u, -0.36 + 1.62 * smooth(u))
}
function travel(e: Strike, t: number) {
  const span = Math.max(0.001, e.time - e.launch)
  const u = clamp((t - e.launch) / span)
  if (u < 0.47) return path(e.lane, (u / 0.47) ** 1.34)
  const p = path(e.lane, 1)
  const v = (u - 0.47) / 0.53
  p.y += (deck + ballR - p.y) * (0.47 * v + 0.53 * v * v)
  if (t > e.time) {
    const b = clamp((t - e.time) / 0.19)
    p.y += 0.25 * Math.sin(pi * b) - b * b * 0.5
    p.z += b * 0.31
  }
  return p
}
function displayBall(h: Bench) {
  const node = h.group(h.root, [0, 0, 0], true)
  h.part(node, 'sphere', silver, [0, 0, 0], [ballR, ballR, ballR])
  h.ring(node, [0, 0, 0], ballR, gold, 'band', 'y')
  const spark = h.spark(node, [0, 0, 0], 1, 0x87e8ff, 0.01)
  return { node, spark }
}

export function mechanism() {
  const h = new Bench(),
    base = h.root
  const wheels: { node: T.Object3D; rate: number; index: number }[] = []
  const pendulums: T.Object3D[] = []
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    vertexShader: `varying vec3 n,v;void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 n,v;void main(){
   float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.);
   float strip=pow(max(0.,dot(reflect(-normalize(v),normalize(n)),normalize(vec3(.22,.32,-.88)))),45.);
   gl_FragColor=vec4(.5+strip,.82+strip,1.,.023+.74*f+.53*strip);}`,
  })
  // Graduated resonator stack, twin escapements and an astronomical power train.
  for (let i = -23; i <= 23; i++) {
    const height = 5.42 + 1.68 * Math.sin(i * 0.33) ** 2
    const x = i * 0.31
    h.drum(base, [x, height * 0.5, -3.35], 0.14, height, i % 4 ? iron : copper, 'y')
    for (const y of [1.4, height - 0.62, height - 0.18]) h.drum(base, [x, y, -3.35], 0.157, 0.076, gold, 'y')
    h.part(base, 'box', dark, [x, height - 0.42, -3.21], [0.14, 0.2, 0.042])
  }
  const addWheel = (x: number, y: number, z: number, count: number, reverse: number, index = -1) => {
    const node = h.gear(base, [x, y, z], count * 0.029, count, reverse < 0 ? copper : gold)
    wheels.push({ node, rate: (reverse * 11) / count, index })
    h.rod(base, [x, y, -3.1], [x, y, z + 0.17], 0.065, silver)
  }
  addWheel(0, 3.38, -1.51, 72, 1)
  addWheel(0, 3.38, -1.03, 33, -1)
  for (let i = 0; i < 96; i++) {
    const a = (i * tau) / 96
    h.part(
      base,
      'box',
      i % 4 ? copper : glow,
      [2.26 * Math.cos(a), 3.38 + 2.26 * Math.sin(a), -1.71],
      [i % 4 ? 0.11 : 0.22, 0.024, 0.027],
      [0, 0, a],
    )
  }
  for (const r of [2.16, 2.43, 2.51]) h.ring(base, [0, 3.38, -1.81], r, gold)
  for (const sign of [-1, 1]) {
    for (const [i, [x, y, count, reverse]] of [
      [2.85, 3.78, 28, -1],
      [3.86, 2.59, 26, 1],
      [4.52, 4.28, 37, -1],
    ].entries())
      addWheel(sign * x, y, -1.48, count, reverse, i + (sign > 0 ? 3 : 0))
    const tower = h.group(base, [sign * 4.65, 0, 0.45])
    for (const x of [-0.34, 0.34]) {
      h.drum(tower, [x, 2.65, 0], 0.08, 5.28, copper, 'y')
      for (const y of [0.95, 1.16, 3.7, 4.7, 4.97]) h.drum(tower, [x, y, 0], 0.106, 0.091, gold, 'y')
    }
    const pend = h.group(tower, [0, 4.86, 0.22], true)
    h.rod(pend, [0, 0, 0], [0, -2.97, 0], 0.054, gold)
    h.drum(pend, [0, -2.95, 0], 0.37, 0.18, gold)
    h.ring(pend, [0, -2.95, 0.107], 0.31, silver)
    pendulums.push(pend)
    h.rod(tower, [-0.56, 4.89, 0], [0.56, 4.89, 0], 0.13, gold)
    h.spark(tower, [0, 4.95, 0], 2.6, 0xffbb73, 0.6)
    h.tube(
      base,
      'return' + sign,
      [
        [sign * 3.72, 0.46, 1.6],
        [sign * 5.36, 0.6, 1.2],
        [sign * 5.45, 4.64, 0.35],
        [sign * 4.51, 5.43, 0.17],
        [sign * 2.92, 4.67, -0.48],
      ],
      0.084,
      copper,
      64,
    )
  }
  for (const [i, y] of [0.24, 0.49, 0.56, 0.71, 0.87].entries())
    h.part(
      base,
      'bevel',
      i % 2 ? gold : walnut,
      [0, y, 0.59],
      [9.64 - i * 0.21, i % 2 ? 0.04 : 0.26, 3.74 - i * 0.17],
    )
  h.part(base, 'box', dark, [0, 0.05, 0.6], [9.4, 0.8, 3.4])
  h.drum(base, [0, 1.42, 0.47], 0.106, 8.18, copper, 'x')
  h.drum(base, [0, 3.56, -0.18], 0.095, 8.54, gold, 'x')
  const axle = h.group(base, [0, 0.69, 2.25], true)
  h.drum(axle, [0, 0, 0], 0.16, 8.2, silver, 'x')
  const pads = Array.from({ length: 17 }, (_, lane) => {
    const x = xFor(lane)
    const p = path(lane, 0)
    const curve = new T.CatmullRomCurve3(Array.from({ length: 21 }, (_, j) => path(lane, j / 20)))
    h.scene.add(new T.Mesh(new T.TubeGeometry(curve, 26, 0.163, 14), glass))
    for (const side of [-1, 1]) {
      const track = curve.getPoints(12).map((pt): XYZ => [pt.x + side * 0.092, pt.y - 0.13, pt.z - 0.04])
      h.tube(base, 'rail' + lane + '-' + side, track, 0.012, side < 0 ? gold : copper, 21)
    }
    for (const j of [0, 0.45, 0.9, 1]) {
      const pos = curve.getPointAt(j)
      const collar = h.ring(base, pos.toArray(), 0.175, j === 1 ? glow : gold, 'band')
      collar.quaternion.setFromUnitVectors(new V(0, 0, 1), curve.getTangentAt(j))
    }
    h.rod(base, [p.x, p.y, -1.37], p.toArray(), 0.035, copper)
    h.drum(base, [p.x, p.y + 0.23, p.z], 0.16, 0.38, gold, 'y')
    const gate = h.group(base, [x, railTop(lane) - 1.14, 1.27], true)
    h.part(gate, 'box', gold, [0.11, 0, 0.04], [0.26, 0.037, 0.21])
    const block = h.group(base, [x, deck - 0.09, 1.26], true)
    h.part(block, 'bevel', lane % 2 ? walnut : iron, [0, -0.04, 0], [0.414, 0.148, 1.47])
    const bar = h.part(
      block,
      'bevel',
      lane % 2 ? gold : silver,
      [0, 0.068, 0],
      [0.375, 0.044, 1.32 - 0.024 * lane],
    )
    for (const z of [-0.39, 0.39]) h.bolt(block, [0, 0.095, z], 0.022, 'y')
    h.drum(block, [0, 0.089, 0], 0.142, 0.008, iron, 'y')
    h.ring(block, [0, 0.091, 0], 0.123, gold, 'band', 'y')
    const hammer = h.group(base, [x, 1.44, 0.49], true)
    h.rod(hammer, [0, 0, 0], [0, 0.61, 0], 0.043, gold)
    h.part(hammer, 'bevel', ceramic, [0, 0.627, 0], [0.21, 0.157, 0.17])
    h.drum(hammer, [0, 0, 0], 0.105, 0.28, iron, 'x')
    // Each station is a switchable striker. The pick, drum and felt head
    // replace each other as the next scored family reaches its contact.
    const pick = h.group(hammer, [0, 0.627, -0.081], true)
    h.part(pick, 'bevel', gold, [0, 0, -0.033], [0.142, 0.142, 0.026], [0, 0, pi * 0.25])
    const drum = h.group(base, [x, 1.778, -0.153], true)
    h.drum(drum, [0, 0, -0.087], 0.18, 0.177, copper)
    const skin = h.drum(drum, [0, 0, 0.019], 0.176, 0.042, ceramic)
    h.ring(drum, [0, 0, 0.04], 0.174, gold, 'band')
    const strings = h.group(base, [x, 1.51, 0.075], true)
    for (const dx of [-0.041, 0, 0.041]) {
      h.rod(strings, [dx, 0, 0], [dx, 1.88, 0], dx === 0 ? 0.012 : 0.008, silver)
    }
    h.drum(base, [x, 3.415, 0.088], 0.075, 0.154, gold)
    h.drum(axle, [x, 0, 0], 0.19, 0.063, lane % 2 ? iron : gold, 'x')
    const spring = h.group(base, [x, 0.94, 2.23], true)
    h.tube(
      spring,
      'returnSpring',
      Array.from({ length: 52 }, (_, i) => [
        0.112 * Math.cos(i * 0.81),
        -i * 0.014,
        0.112 * Math.sin(i * 0.81),
      ]),
      0.013,
      copper,
      53,
    )
    const impact = h.spark(block, [0, 0.22, 0.035], 1.38, 0xffb352, 0.01)
    // Six route lamps per key show which striker was engaged on contact.
    const lamps = Array.from({ length: 6 }, (_, r) =>
      h.part(block, 'bead', glowColor(r), [(r - 2.5) * 0.058, 0.001, 0.743], [0.018, 0.018, 0.018]),
    )
    return { gate, bar, block, hammer, strings, spring, impact, lamps, skin, pick, drum }
  })
  const orbs = Array.from({ length: 56 }, () => displayBall(h))
  const target = new V()
  const families = ['vocals', 'piano', 'guitar', 'bass', 'drums', 'other']
  return mount(h, (f, data) => {
    const slow = f.t * f.motion
    for (const wheel of wheels) {
      const blocked = data.blocked === 'all' || families[wheel.index] === data.blocked
      wheel.node.rotation.z = blocked ? 0 : slow * wheel.rate
    }
    pendulums.forEach(
      (p, i) => (p.rotation.z = data.blocked === 'all' ? 0 : Math.sin(slow * 3.5 + i * pi) * 0.214),
    )
    axle.rotation.x = data.blocked === 'all' ? 0 : -slow * 1.14
    const upcoming = slice(data.events, f.t, 1.25, 2)
    const next: Strike[] = [],
      recent: Strike[] = []
    let shown = 0
    for (const e of upcoming) {
      if (e.disabled) continue
      if (e.time > f.t) next[e.lane] ??= e
      else recent[e.lane] = e
      if (f.t >= e.launch && f.t <= e.time + 0.19 && shown < orbs.length) {
        const ball = orbs[shown++]
        const p = travel(e, f.t)
        ball.node.position.copy(p)
        ball.node.scale.setScalar(Math.max(0.00001, 1 - smooth((f.t - e.time - 0.075) / 0.115)))
        ball.node.rotation.x = 11 * (f.t - e.launch)
        ball.spark.emission = e.id === data.hero?.id ? 1.3 : 0.24
      }
    }
    for (let i = shown; i < orbs.length; i++) orbs[i].node.scale.setScalar(0.00001)
    pads.forEach(({ gate, bar, block, hammer, strings, spring, impact, lamps, skin, pick, drum }, lane) => {
      const past = recent[lane],
        n = next[lane]
      const age = f.t - (past?.time ?? -1)
      const power = lightPulse(age, (past?.velocity ?? 0) / 100)
      const dt = (n?.time ?? Infinity) - f.t
      const approach = smooth(1 - dt / 0.12),
        strike = Math.max(approach, Math.exp(-9 * age))
      const route = approach > 0.01 ? n?.route : past?.route
      gate.rotation.z = 1.27 * smooth(1 - Math.abs(dt - 0.36) / 0.138)
      hammer.rotation.x = 0.12 - (route === 4 ? 1.12 : 0.69) * strike
      hammer.rotation.z = route === 2 || route === 3 ? 0.175 * strike : 0
      pick.scale.setScalar(route === 2 || route === 3 ? 1 : 0.00001)
      drum.scale.setScalar(route === 4 ? 1 : 0.00001)
      skin.emission = power * 1.56
      skin.position.z = 0.019 + Math.sin(113 * age) * power * 0.019
      const midi = approach > 0.01 ? n?.midi : past?.midi
      const hz = 440 * 2 ** (((midi ?? 69) - 69) / 12)
      // Slow the apparent vibration to a range the viewer can follow.
      strings.rotation.z = 0.018 * Math.sin(age * tau * Math.min(16, hz / 40)) * power
      strings.scale.x = route === 3 ? 2 : 1
      strings.scale.y = route === 4 ? 0.00001 : 1 - 0.1 * strike
      bar.emission = power * 2.5
      impact.emission = power * 2.4
      block.position.y = deck - 0.09 - 0.085 * power * Math.sin(pi * clamp(age / 0.09))
      spring.scale.y = 1 - 0.32 * strike
      lamps.forEach((lamp, i) => (lamp.emission = route === i ? power * 4 + approach : 0.012))
    })
    let focus = 0
    target.set(0, 2.6, 0.59)
    const hero = data.hero
    if (hero && !hero.disabled) {
      const p = travel(hero, f.t)
      h.uniforms.marble.value.copy(p)
      focus = data.follow
        ? smooth((f.t - hero.launch + 0.56) / 0.54) * smooth((hero.time + 0.68 - f.t) / 0.56)
        : 0
      target.lerp(p, focus)
    } else h.uniforms.marble.value.set(80, 80, 80)
    const cameraDistance = 10.99 - focus * 7.18
    h.cameraRig(
      f,
      target,
      cameraDistance,
      0.147 + 0.084 * Math.sin(slow * 0.31) + focus * 0.31,
      0.24 + focus * 0.13,
      41,
    )
  })
}
