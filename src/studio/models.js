import { batchHardware } from './batches.js'
import * as T from 'three'
import { keyboard } from './keyboard.js'
import { upper, sounding, activePart, bendAt, clamp, smooth } from './score'
const { sin, cos } = Math
const voiceColors = ['#7ecafc', '#afa2ff', '#ffbc88', '#f7a4dc']
export function createModels(scene, tracks, quality) {
  let frame
  const V = T.Vector3
  function power(m, t) {
    return (
      frame.score.activation?.[m.key]?.[frame.index] ?? Math.max(0, ...sounding(m, t).map((e) => e.v / 127))
    )
  }
  const tau = 2 * Math.PI,
    pt = (...p) => new V(...p),
    mat = (c, r = 0.31, m = 0.18) =>
      new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: T.DoubleSide })
  const gold = mat(0xeab05d, 0.24, 0.8),
    lightGold = mat(0xffd288, 0.28, 0.73),
    silver = mat(0xc8d4df, 0.19, 0.87),
    iron = mat(0x38333a, 0.33, 0.64),
    black = mat(0x16141a, 0.38, 0.22),
    coal = mat(0x08070a, 0.7, 0),
    ivory = mat(0xf7e1bb, 0.44, 0.15),
    mahogany = mat(0x63250e, 0.32, 0.2),
    warm = mat(0xcb6a27, 0.3, 0.26),
    red = mat(0x892122),
    blue = mat(0x7595a4, 0.34, 0.56)
  const glow = () => {
    const a = mat(0xffab4b, 0.22, 0.34)
    a.emissive.setHex(0xff7a18)
    return a
  }
  const env = document.createElement('canvas')
  env.width = 512
  env.height = 256
  const ctx = env.getContext('2d')
  const gradient = ctx.createLinearGradient(0, 0, 0, 256)
  ;['#d8d5d3', '#4b3e38', '#151018', '#8b8178', '#251711'].forEach((c, i) => gradient.addColorStop(i / 4, c))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 512, 256)
  for (const [x, y, w, h, c] of [
    [22, 45, 87, 101, 'white'],
    [148, 75, 17, 140, '#ffdba9'],
    [310, 20, 67, 107, '#ffffef'],
    [420, 82, 12, 70, '#cde9ff'],
    [468, 120, 30, 63, 'white'],
    [10, 160, 236, 8, '#eee1be'],
  ]) {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  scene.environment = new T.CanvasTexture(env)
  scene.environment.mapping = T.EquirectangularReflectionMapping
  scene.environment.colorSpace = T.SRGBColorSpace
  const back = document.createElement('canvas')
  back.width = back.height = 512
  const bg = back.getContext('2d'),
    rad = bg.createRadialGradient(252, 266, 0, 252, 266, 320)
  rad.addColorStop(0, '#2a3346')
  rad.addColorStop(0.62, '#101828')
  rad.addColorStop(1, '#04070d')
  bg.fillStyle = rad
  bg.fillRect(0, 0, 512, 512)
  scene.background = new T.CanvasTexture(back)
  scene.background.colorSpace = T.SRGBColorSpace
  function sun(c, p, power) {
    const s = new T.DirectionalLight(c, power)
    s.position.set(...p)
    scene.add(s)
    return s
  }
  sun(0xffedcf, [-6, 8, 9], 2.05)
  sun(0xd4aaff, [8, 4, -4], 2.15)
  sun(0x88c5ff, [1, -5, 6], 0.64)
  scene.add(new T.HemisphereLight(0xffeddc, 0x806651, 0.5))
  const cylinder = new T.CylinderGeometry(1, 1, 1, quality < 2 ? 16 : 32)
  const unit = new T.SphereGeometry(1, quality < 2 ? 10 : 18, quality < 2 ? 7 : 11),
    boxGeo = new T.BoxGeometry(),
    rod = new T.CylinderGeometry(1, 1, 1, 16)
  let root
  function group(parent = root) {
    const a = new T.Group()
    parent.add(a)
    return a
  }
  function mesh(geo, m, pos = [0, 0, 0], parent = root) {
    const o = new T.Mesh(geo, m)
    o.position.set(...pos)
    o.castShadow = o.receiveShadow = true
    parent.add(o)
    return o
  }
  function ball(m, p, x, y = x, z = x, parent = root) {
    const a = mesh(unit, m, p, parent)
    a.scale.set(x, y, z)
    return a
  }
  function box(m, p, x, y, z, parent = root) {
    const a = mesh(boxGeo, m, p, parent)
    a.scale.set(x, y, z)
    return a
  }
  function cyl(m, p, r, l, axis = 'z', parent = root, rTop = r) {
    const a = mesh(
      rTop === r ? cylinder : new T.CylinderGeometry(rTop, r, l, quality < 2 ? 16 : 32),
      m,
      p,
      parent,
    )
    if (rTop === r) a.scale.set(r, l, r)
    if (axis === 'x') a.rotation.z = -Math.PI / 2
    if (axis === 'z') a.rotation.x = Math.PI / 2
    return a
  }
  function ring(m, p, r, w, axis = 'z', parent = root) {
    const a = mesh(new T.TorusGeometry(r, w, quality < 2 ? 5 : 7, quality < 2 ? 32 : 56), m, p, parent)
    if (axis === 'x') a.rotation.y = Math.PI / 2
    if (axis === 'y') a.rotation.x = Math.PI / 2
    return a
  }
  function tube(m, points, r, parent = root) {
    const curve = new T.CatmullRomCurve3(points.map((q) => pt(...q)))
    return mesh(
      new T.TubeGeometry(curve, Math.max(20, points.length * 5), r, 10, false),
      m,
      [0, 0, 0],
      parent,
    )
  }
  function stick(m, start, end, r, parent = root) {
    const a = mesh(rod, m, [0, 0, 0], parent)
    function set(s, e) {
      const u = pt(...s),
        v = pt(...e)
      a.position.copy(u).lerp(v, 0.5)
      a.scale.set(r, u.distanceTo(v), r)
      a.quaternion.setFromUnitVectors(pt(0, 1, 0), v.sub(u).normalize())
    }
    set(start, end)
    return set
  }
  function finger(parent, material, size = 1) {
    const joint = [0, 1, 2, 3].map((i) =>
      ball(i === 3 ? black : iron, [0, 0, 0], size * (i === 3 ? 0.11 : 0.14), undefined, undefined, parent),
    )
    const links = [0, 1, 2].map(() => stick(material, [0, 0, 0], [1, 1, 1], size * 0.118, parent))
    return (a, b, h) => {
      const p = pt(...a),
        q = pt(...b),
        vec = pt(0, 0, h)
      const points = [
        p,
        p.clone().lerp(q, 0.41).add(vec),
        p.clone().lerp(q, 0.79).addScaledVector(vec, 0.65),
        q,
      ]
      joint.forEach((o, i) => o.position.copy(points[i]))
      links.forEach((fn, i) => fn(points[i].toArray(), points[i + 1].toArray()))
    }
  }
  function grip(parent, x, y, z) {
    ball(iron, [x, y, z], 0.69, 0.65, 0.41, parent)
    cyl(gold, [x, y - 0.59, z], 0.42, 0.15, 'y', parent)
    cyl(black, [x, y - 1.45, z - 0.15], 0.39, 1.66, 'y', parent, 0.34).rotation.x = 0.18
    for (let i = 0; i < 4; i++) {
      const f = finger(parent, ivory, 0.97),
        d = (i - 1.5) * 0.285
      f([x - 0.31, y + d, z + 0.09], [x + 0.52, y + d, z - 0.11], 0.48)
    }
    finger(parent, ivory, 1.14)([x - 0.4, y - 0.34, z - 0.1], [x + 0.03, y + 0.4, z - 0.17], -0.23)
  }
  function plank(material, shape, depth, z, bevel = 0.04, parent = root) {
    return mesh(
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: bevel,
        bevelThickness: bevel,
        curveSegments: quality < 2 ? 8 : 16,
      }),
      material,
      [0, 0, z],
      parent,
    )
  }
  function guitar(kind) {
    const track = tracks[kind === 'lead' ? 2 : 3],
      bass = kind === 'ebass',
      lead = !bass,
      count = bass ? 4 : 6
    const finish = mat(0xffffff, 0.225, 0.22),
      coat = mat(lead ? 0x53090d : 0x221924, 0.23, 0.31)
    const tex = document.createElement('canvas')
    tex.width = 1024
    tex.height = 840
    const c = tex.getContext('2d'),
      g = c.createRadialGradient(525, 425, 65, 510, 429, 497)
    const colors = lead
      ? ['#ff463e', '#dc1c24', '#a80a16', '#780714', '#3a0a15']
      : ['#883926', '#652d20', '#401619', '#28141a', '#140f18']
    colors.forEach((col, i) => g.addColorStop(i * 0.25, col))
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 840)
    for (let j = 0; j < 140; j++) {
      c.beginPath()
      c.moveTo(j * 7.9, 0)
      c.bezierCurveTo(j * 7.9 + 15, 207, j * 7.9 - 18, 350, j * 7.9, 420)
      c.bezierCurveTo(j * 7.9 - 18, 490, j * 7.9 + 15, 635, j * 7.9, 840)
      c.lineWidth = 3 + 1.3 * Math.sin(j * 4)
      c.strokeStyle = j % 2 ? '#ffefb319' : '#49170a0e'
      c.stroke()
    }
    for (let j = 0; j < 840; j++) {
      c.fillStyle = j % 2 ? '#1708050a' : '#ffffff0a'
      c.fillRect(0, j, 1024, 1)
    }
    finish.map = new T.CanvasTexture(tex)
    finish.map.colorSpace = T.SRGBColorSpace
    finish.map.repeat.set(1 / 7, 1 / 5.55)
    finish.map.offset.set(-0.135, 0.5)
    const shape = new T.Shape()
    shape.moveTo(1.65, 0.12)
    if (lead) {
      shape.bezierCurveTo(2.95, 0.65, 2.45, 1.57, 1.04, 1.49)
      shape.bezierCurveTo(0.38, 1.51, 1.42, 2.54, 3.06, 1.95)
      shape.bezierCurveTo(4.17, 1.49, 4.41, 2.66, 5.9, 2.57)
      shape.bezierCurveTo(8.65, 2.42, 8.65, -2.42, 5.9, -2.57)
      shape.bezierCurveTo(4.41, -2.66, 4.17, -1.49, 3.06, -1.95)
      shape.bezierCurveTo(1.42, -2.54, 0.38, -1.51, 1.04, -1.49)
      shape.bezierCurveTo(2.45, -1.57, 2.95, -0.65, 1.65, -0.12)
    } else {
      shape.bezierCurveTo(2.45, 1.82, 0.04, 1.19, 0.34, 1.84)
      shape.bezierCurveTo(0.56, 2.51, 2.34, 2.04, 3.23, 1.81)
      shape.bezierCurveTo(4.2, 1.56, 4.42, 2.32, 6.23, 2.24)
      shape.bezierCurveTo(8.7, 2.07, 8.89, -2.52, 5.62, -2.42)
      shape.bezierCurveTo(4.43, -2.5, 4.05, -1.51, 3.32, -1.86)
      shape.bezierCurveTo(1.08, -2.97, 1.28, -1.35, 1.8, -1.56)
      shape.bezierCurveTo(2.95, -1.62, 3.12, -0.53, 1.65, -0.28)
    }
    shape.closePath()
    plank(coat, shape, 0.63, -0.56, 0.107)
    plank(ivory, shape, 0.062, 0.144, 0.074)
    plank(finish, shape, 0.071, 0.247, 0.034)
    const nut = -6.17,
      bridge = 5.18,
      fret = (i) => nut + (bridge - nut) * (1 - 2 ** (-i / 12))
    const fretboard = mat(lead ? 0x151219 : 0x181319, 0.43, 0.08)
    const neck = new T.Shape()
    neck.moveTo(nut, -0.434)
    neck.lineTo(fret(bass ? 22 : 24), -0.59)
    neck.lineTo(fret(bass ? 22 : 24), 0.59)
    neck.lineTo(nut, 0.434)
    neck.closePath()
    plank(mahogany, neck, 0.35, -0.14, 0.094)
    plank(lead ? ivory : warm, neck, 0.073, 0.268, 0.032)
    plank(fretboard, neck, 0.065, 0.355, 0.018)
    box(ivory, [nut, 0, 0.458], 0.074, 0.885, 0.136)
    for (let j = 1; j <= (bass ? 22 : 24); j++) {
      const a = fret(j),
        b = fret(j - 1),
        x = (a + b) * 0.5,
        width = 0.87 + (a - nut) * 0.037
      cyl(silver, [a, 0, 0.449], 0.021, width, 'y')
      if ([3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(j)) {
        if (lead) {
          for (const y of j % 12 === 0 ? [-0.29, 0, 0.29] : j === 7 || j === 19 ? [-0.168, 0.168] : [0])
            cyl(ivory, [x, y, 0.44], 0.058, 0.012)
        } else for (let y of j === 12 ? [-0.195, 0.195] : [0]) cyl(ivory, [x, y, 0.44], 0.067, 0.012)
      }
    }
    const head = new T.Shape()
    head.moveTo(-6.19, 0.434)
    head.lineTo(-6.61, 0.705)
    head.lineTo(-8.5, 0.603)
    head.quadraticCurveTo(-8.19, 0, -8.5, -0.603)
    head.lineTo(-6.61, -0.705)
    head.lineTo(-6.19, -0.434)
    head.closePath()
    plank(coat, head, 0.3, -0.08, 0.061)
    plank(black, head, 0.023, 0.28, 0.032)
    for (let side of [-1, 1])
      for (let j = 0; j < count / 2; j++) {
        const x = -6.76 - j * (bass ? 0.97 : 0.64)
        cyl(silver, [x, 0.443 * side, 0.38], 0.111, 0.194)
        ring(gold, [x, 0.443 * side, 0.45], 0.125, 0.014)
        cyl(silver, [x, 0.752 * side, 0.081], 0.048, 0.355, 'y')
        ball(lead ? ivory : silver, [x, 0.975 * side, 0.079], 0.187, 0.123, 0.126)
      }
    for (let s of [1, -1]) stick(lightGold, [-7.98, 0, 0.322], [-7.44, s * 0.157, 0.322], 0.026)
    if (lead) {
      const plate = new T.Shape()
      plate.moveTo(2.35, 0.62)
      plate.bezierCurveTo(4.42, 1.33, 5.5, 0.92, 6.11, 0.41)
      plate.bezierCurveTo(7.41, -0.85, 6.33, -2.49, 5.15, -1.95)
      plate.bezierCurveTo(3.54, -1.17, 3.39, -1.86, 1.68, -1.73)
      plate.quadraticCurveTo(2.82, -1.38, 2.35, -0.62)
      plate.closePath()
      plank(black, plate, 0.043, 0.354, 0.014)
      for (const x of [2.78, 3.63, 4.47]) {
        box(silver, [x, 0, 0.433], 0.419, 1.43, 0.068)
        box(coal, [x, 0, 0.486], 0.344, 1.35, 0.085)
        for (let j = 0; j < 6; j++) cyl(silver, [x, (j - 2.5) * 0.206, 0.531], 0.047, 0.036)
        for (let j of [-1, 1]) cyl(silver, [x, j * 0.748, 0.42], 0.039, 0.044)
      }
      for (let x of [3.25, 3.65, 4.05])
        for (let y of [-1, -1.38]) {
          box(silver, [x, y, 0.416], 0.19, 0.32, 0.017)
          box(iron, [x, y, 0.434], 0.15, 0.29, 0.031)
          box(red, [x, y + 0.05, 0.488], 0.119, 0.157, 0.11)
        }
      tube(
        silver,
        [
          [5.81, -0.53, 0.62],
          [5.57, -0.856, 0.94],
          [4.82, -1.3, 1.01],
          [4.04, -1.71, 1.1],
        ],
        0.041,
      )
      stick(black, [4.46, -1.49, 1.052], [3.86, -1.81, 1.135], 0.094)
    } else
      for (const x of [2.68, 4.56]) {
        box(black, [x, 0, 0.396], 0.804, 1.654, 0.094)
        box(black, [x, 0, 0.455], 0.636, 1.442, 0.071)
        for (const d of [1, -1]) {
          box(black, [x + 0.145 * d, 0, 0.505], 0.28, 1.355, 0.054)
          for (let i = 0; i < count; i++)
            cyl(
              silver,
              [x + 0.145 * d, (i - (count - 1) * 0.5) * (bass ? 0.296 : 0.208), 0.541],
              0.048,
              0.033,
            )
          for (let side of [1, -1]) cyl(silver, [x + 0.297 * d, side * 0.762, 0.449], 0.028, 0.017)
        }
      }
    box(silver, [bridge, 0, 0.459], 0.23, 1.49, 0.213)
    box(silver, [5.838, 0, 0.46], 0.26, 1.58, 0.217)
    for (const d of [-1, 1]) for (const x of [bridge, 5.838]) cyl(silver, [x, d * 0.731, 0.576], 0.092, 0.049)
    if (!lead) {
      const toggle = [4.28, -1.48]
      cyl(ivory, [...toggle, 0.359], 0.231, 0.05)
      cyl(gold, [...toggle, 0.41], 0.124, 0.104)
      stick(silver, [...toggle, 0.435], [toggle[0] - 0.11, toggle[1], 0.704], 0.038)
      ball(ivory, [toggle[0] - 0.11, toggle[1], 0.718], 0.071)
    }
    for (const [x, y] of lead
      ? [
          [5.23, -1.606],
          [6.13, -1.09],
        ]
      : [
          [5.5, -1.17],
          [6.31, -1.05],
          [6.89, -0.8],
        ]) {
      cyl(black, [x, y, 0.401], 0.24, 0.096)
      cyl(silver, [x, y, 0.514], 0.215, 0.187, 'z', root, 0.17)
      ring(lightGold, [x, y, 0.612], 0.156, 0.018)
      box(ivory, [x, y + 0.08, 0.62], 0.024, 0.128, 0.019)
    }
    const spread = (x) => (bass ? 0.216 : 0.137) + (0.081 * (x - nut)) / (bridge - nut),
      lineY = (j, x) => ((count - 1) / 2 - j) * spread(x)
    const strings = []
    for (let j = 0; j < count; j++) {
      const side = j < count / 2 ? 1 : -1,
        peg = -6.76 - Math.min(j, count - 1 - j) * (bass ? 0.97 : 0.64),
        y = lineY(j, bridge)
      const m = mat(0xe1d7c8, 0.19, 0.67),
        radius = (bass ? 0.026 : 0.015) - j * 0.00147
      const set = stick(m, [nut, lineY(j, nut), 0.526], [bridge, y, 0.647], radius)
      const left = stick(m, [nut, lineY(j, nut), 0.526], [nut + 0.01, lineY(j, nut), 0.526], radius)
      stick(m, [peg, side * 0.443, 0.481], [nut, lineY(j, nut), 0.526], radius)
      stick(m, [bridge, y, 0.647], [5.84, y, 0.566], radius)
      box(silver, [bridge, y, 0.604], 0.156, 0.149, 0.094)
      strings.push({ set, left, m, second: stick(m, [nut, 0, 0], [bridge, 0, 0], radius) })
    }
    const palm = group()
    ball(iron, [0, -1.234, -0.162], 0.996, 0.576, 0.401, palm)
    ball(blue, [0, -1.284, 0.079], 0.909, 0.528, 0.242, palm)
    stick(iron, [-0.3, -1.5, -0.18], [-2.21, -4, -1.28], 0.376, palm)
    stick(gold, [-0.35, -1.58, -0.217], [-0.524, -1.78, -0.313], 0.414, palm)
    finger(palm, ivory, 1.16)([-0.5, -1, 0], [-0.44, 0.52, -0.113], -0.397)
    const fingers = Array.from({ length: 4 }, () => finger(root, ivory, 0.935))
    const picking = group()
    ball(iron, [0.5, 1.02, 1.04], 0.714, 0.684, 0.444, picking)
    ball(blue, [0.54, 1.11, 1.245], 0.628, 0.631, 0.317, picking)
    stick(iron, [0.82, 1.33, 1], [2.681, 3.844, 0.482], 0.409, picking)
    stick(gold, [0.94, 1.511, 0.965], [1.14, 1.788, 0.913], 0.43, picking)
    for (let j = 0; j < 4; j++)
      finger(picking, ivory, 0.963)(
        [0.138 + j * 0.305, 0.785, 1],
        [j * 0.344, 0.062 + j * 0.117, 0.903],
        0.315,
      )
    finger(picking, ivory, 1.17)([0.06, 1.08, 1.05], [-0.056, 0.127, 1.153], 0.14)
    const pick = new T.Shape()
    pick.moveTo(-0.19, 0.202)
    pick.quadraticCurveTo(0, 0.36, 0.196, 0.17)
    pick.lineTo(0.026, -0.19)
    pick.closePath()
    if (lead) plank(lightGold, pick, 0.05, 0.665, 0.011, picking)
    else finger(picking, ivory, 1.01)([0, 0.68, 1.24], [0, -0.08, 0.716], 0.14)
    const info = {
      shots: [
        ['Overview', -0.12, -0.4, 1, -0.18, 0, 0],
        ['Fretboard', -0.18, -0.5, 2.36, -1, 0, 0.52],
        ['Pick', 0.31, 0.31, 2.45, 3.59, 0, 0.61],
        ['Strings', 1.12, -0.27, 1.55, 1.08, 0, 0.37],
      ],
      span: 19.36,
      height: 9.85,
      animate(t, { ev, idx, active, age }) {
        const j = ev.string,
          f = ev.fret,
          prev = track.part[Math.max(0, idx - 1)] ?? ev,
          blend = smooth((age + 0.048) / 0.078)
        const xFor = (a) =>
          fret(a.fret) - Math.min(0.123, (fret(a.fret) - fret(Math.max(0, a.fret - 1))) * 0.41)
        const x = xFor(prev) * (1 - blend) + xFor(ev) * blend
        const down = active ? smooth((age + 0.021) / 0.049) * smooth((ev.d - age) / 0.062) : 0
        const pressed = sounding(track, t).filter((a) => a === ev || Math.abs(a.fret - f) <= 4)
        const fingered = (i) => pressed.find((a) => a.finger === i + 1)
        const bend = bendAt(ev, age),
          dy = (j >= count / 2 ? -0.127 : 0.127) * bend * down
        const y = lineY(j, x) + dy,
          z = 0.527 + (0.121 * (x - nut)) / (bridge - nut)
        const center = x + (0.5 * 3 - ev.finger + 1) * 0.319 + (f ? 0 : 0.71)
        palm.position.x = center
        info.shots[1][4] = center
        fingers.forEach((fn, i) => {
          const q = i - 1.5,
            k = f && ev.finger === i + 1 ? down : 0
          const other = fingered(i)
          let tip = [center + 0.319 * q, y, z + 0.097 + 0.507 * (1 - k)]
          if (other && other !== ev) {
            const px = xFor(other)
            tip = [px, lineY(other.string, px), 0.62 + (0.121 * (px - nut)) / (bridge - nut)]
          }
          fn([center + 0.361 * q, -1.169, 0.089], tip, 0.834)
        })

        strings.forEach(({ m, set, left, second }, i) => {
          const note = pressed.find((a) => a.string === i)
          const p = note?.fret ? (note === ev ? x : xFor(note)) : nut + 0.001
          const b = note === ev ? dy : 0
          const hit = [p, lineY(i, p) + b, 0.526 + (0.121 * (p - nut)) / (bridge - nut)]
          const elapsed = note ? t - note.t : 0
          const energy = note ? (note.v / 127) * Math.exp(-elapsed * 2.8) : 0
          const vibration = 0.126 * frame.motion * energy * Math.sin(2 * Math.PI * (7 + i * 0.6) * elapsed)
          const mid = [
            (p + bridge) * 0.5,
            (hit[1] + lineY(i, bridge)) * 0.5 + vibration,
            (hit[2] + 0.647) * 0.5 + vibration * 0.3,
          ]
          left([nut, lineY(i, nut), 0.526], hit)
          set(hit, mid)
          second(mid, [bridge, lineY(i, bridge), 0.647])
          m.emissive.setHex(bass ? 0x58ddcd : 0xffa23b)
          m.emissiveIntensity = note ? 1 + energy * 2 : 0
        })
        const sweep = active ? ((0.28 * ev.v) / 127) * Math.sin(age * 32) * Math.exp(-age * 7) : 0
        picking.position.set(
          3.73 + 0.19 * frame.motion * Math.sin(t * 2.3),
          lineY(j, 3.76) + sweep,
          0.12 * (1 - down),
        )
      },
    }
    return info
  }

  function percussion(n, inKit = false) {
    const cym = n === 49 || n === 42 || n === 55,
      tom = n === 47,
      r = cym ? (n === 42 ? 2.92 : 3.82) : tom ? 2.92 : 3.56,
      depth = n === 38 ? 1.36 : tom ? 2.91 : 3.85
    const shell = mat(n === 38 ? 0xb4a897 : 0x903417, 0.29, 0.37)
    let membrane
    if (cym) {
      if (n === 42) cyl(gold, [0, 0, -0.163], r, 0.099)
      const profile = [
        [0.08, 0.49],
        [0.59, 0.45],
        [0.8, 0.27],
        [1, 0.155],
        [2, 0.086],
        [r, 0],
      ].map((p) => new T.Vector2(...p))
      membrane = mesh(new T.LatheGeometry(profile, 100), gold)
      membrane.rotation.x = Math.PI / 2
      for (let i = 0; i < (n === 42 ? 15 : 23); i++)
        ring(i % 3 ? lightGold : gold, [0, 0.155 - i * 0.0069, 0], 1.02 + i * 0.121, 0.009, 'y', membrane)
      cyl(silver, [0, 0, -2.05], 0.11, 5.48)
      cyl(black, [0, 0, 0.565], 0.247, 0.214)
      cyl(silver, [0, 0, 0.709], 0.144, 0.174)
    } else {
      cyl(shell, [0, 0, -depth / 2], r, depth)
      for (let j = 0; j < 48; j++) {
        const a = (j * tau) / 48
        cyl(mahogany, [r * cos(a), r * sin(a), -depth * 0.5], 0.013, depth)
      }
      membrane = cyl(mat(0xd3bea4, 0.68, 0.08), [0, 0, 0.03], r, 0.077)
      for (const z of [-depth, 0]) {
        ring(silver, [0, 0, z], r, 0.114)
        ring(black, [0, 0, z + 0.078], r - 0.17, 0.033)
        ring(gold, [0, 0, z + (z === 0 ? -0.26 : 0.26)], r + 0.025, 0.039)
      }
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12,
          x = cos(a) * (r + 0.119),
          y = sin(a) * (r + 0.119)
        cyl(silver, [x, y, -depth / 2], 0.062, depth + 0.3)
        for (const z of [-0.64, -depth + 0.64]) {
          cyl(iron, [x, y, z], 0.133, 0.7)
          cyl(silver, [x, y, z], 0.14, 0.33)
        }
        cyl(silver, [x, y, 0.137], 0.103, 0.096)
      }
      for (const d of [-1, 1])
        stick(silver, [d * r * 0.86, -r * 0.44, -depth / 2], [d * (r + 0.41), -4.68, -depth - 0.42], 0.076)
    }
    if (n === 55) {
      cyl(iron, [0, 0, -0.08], r + 0.05, 0.12)
      ring(lightGold, [0, 0, 0.025], r, 0.07)
      for (const d of [-1, 1]) {
        stick(silver, [d * 4.25, -4.24, -0.2], [d * 4.25, 4.75, -0.2], 0.104)
        stick(black, [d * 2.3, 2.86, 0.08], [d * 2.87, 4.75, -0.2], 0.052)
      }
      stick(gold, [-4.45, 4.75, -0.2], [4.45, 4.75, -0.2], 0.13)
    }
    const sticks =
      inKit && n !== 55
        ? []
        : [-1, 1].map((d) => {
            const lever = group()
            lever.position.set(d * 3.59, -3.11, 1.34)
            const head = n === 55 ? 0.48 : cym ? 0.14 : tom ? 0.237 : 0.426
            stick(warm, [d * 0.51, -0.51, 0.26], [-d * 2.65, 2.67, -1.19 + head], 0.096, lever)
            ball(cym ? ivory : tom ? warm : ivory, [-d * 2.65, 2.67, -1.19 + head], head, head, head, lever)
            grip(lever, 0, 0, -0.04)
            return lever
          })
    const hit = ball(glow(), [0, 0, 0.13], 0.3, 0.3, 0.029)
    hit.userData.individual = true
    return {
      shots: [
        ['Overview', 0.24, -0.63, 1, 0, -0.41, -0.54],
        ['Strike', 0.14, -0.46, 2, 0, -0.52, 0.13],
        ['Profile', 1.34, -0.34, 1, 0, -0.35, -1],
        ['Top', 0, 0, 1.12, 0, 0, 0],
      ],
      span: 13.5,
      height: 13.2,
      animate(t, { ev, age, idx }) {
        const q = age >= 0 ? (Math.exp(-age * 8) * ev.v) / 105 : 0
        sticks.forEach(
          (a, j) =>
            (a.rotation.x =
              0.55 - (idx % 2 === j ? 0.58 : 0) * (age < 0 ? smooth(1 + age / 0.22) : Math.exp(-age * 10))),
        )
        hit.position.x = idx % 2 ? 0.94 : -0.94
        hit.position.y = -0.44
        hit.visible = q > 0.05
        hit.material.emissiveIntensity = 2.3 * q
        hit.scale.set(0.24 + q * 0.2, 0.24 + q * 0.2, 0.029)
        if (!cym) {
          membrane.material.emissive.set(0xe47122)
          membrane.material.emissiveIntensity = 0.48 * q
        }
        membrane.rotation.x = Math.PI / 2 + (cym ? Math.sin(age * 46) * q * 0.105 : 0)
        if (!cym) membrane.position.z = 0.03 - 0.04 * q * cos(age * 111)
      },
    }
  }
  // Small specular stars and a theatrical, backlit microphone quartet.
  function choir() {
    const slots = []
    const points = []
    for (let i = 0; i < 600; i++) points.push(20 * sin(i * 989), 9 * cos(i * 39.41), -8 + 4 * sin(i * 11.9))
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    root.add(
      new T.Points(
        geo,
        new T.PointsMaterial({ color: 0xd2c8ff, size: 0.035, transparent: true, opacity: 0.76 }),
      ),
    )
    const amps = voiceColors.map((c) => {
      const m = mat(c, 0.33, 0.62)
      m.emissive.set(c)
      return m
    })
    const fog = document.createElement('canvas')
    fog.width = fog.height = 256
    const gc = fog.getContext('2d'),
      grad = gc.createRadialGradient(128, 128, 5, 128, 128, 128)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(0.55, '#ffffff3e')
    grad.addColorStop(1, '#ffffff00')
    gc.fillStyle = grad
    gc.fillRect(0, 0, 256, 256)
    const feather = new T.CanvasTexture(fog)
    for (let i = 0; i < 4; i++) {
      const out = group(),
        stem = group(out),
        m = amps[i],
        metal = i % 2 ? lightGold : silver
      const x = [-5.21, -1.91, 1.91, 5.21][i],
        side = i < 2 ? -1 : 1
      out.position.set(x, i === 1 || i === 2 ? 0.83 : -0.74, i === 1 || i === 2 ? 1 : -1)
      out.rotation.y = -side * (i === 1 || i === 2 ? 0.15 : 0.31)
      stem.rotation.z = side * 0.11
      const light = new T.Sprite(
        new T.SpriteMaterial({
          map: feather,
          color: voiceColors[i],
          opacity: 0.55,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      out.add(light)
      light.position.z = -1.4
      light.scale.set(8, 8, 1)
      const halo = ring(m, [0, 0, -0.86], 1.81, 0.018, 'z', out)
      const halo2 = ring(m, [0, 0, -0.87], 1.93, 0.006, 'z', out)
      // A circular pitch display. Twelve positions per octave, from low to high.
      const ticks = Array.from({ length: quality < 2 ? 24 : 48 }, (_, j) => {
        const bar = box(m, [0, 0, -0.88], 0.025, 0.06, 0.025, out)
        const angle = (j * tau) / (quality < 2 ? 24 : 48)
        bar.rotation.z = -angle
        bar.position.set(2.03 * sin(angle), 2.03 * cos(angle), -0.88)
        return bar
      })
      // Rounded capsule, ribs, mesh, tilt screw, cradle and wired stand.
      const capsule = new T.Shape()
      capsule.moveTo(-1, -0.74)
      capsule.quadraticCurveTo(-1, -1.39, -0.38, -1.39)
      capsule.lineTo(0.38, -1.39)
      capsule.quadraticCurveTo(1, -1.39, 1, -0.74)
      capsule.lineTo(1, 0.74)
      capsule.quadraticCurveTo(1, 1.39, 0.38, 1.39)
      capsule.lineTo(-0.38, 1.39)
      capsule.quadraticCurveTo(-1, 1.39, -1, 0.74)
      capsule.closePath()
      plank(metal, capsule, 0.76, -0.38, 0.156, stem)
      const face = plank(coal, capsule, 0.12, 0.431, 0.088, stem)
      face.scale.set(0.883, 0.898, 1)
      for (let d of [-1, 1]) {
        for (let q = 0; q < 7; q++) box(iron, [d * (0.17 + 0.1 * q), 0, 0.64], 0.019, 2.16, 0.016, stem)
        for (let k = -5; k <= 5; k++) {
          const y = k * 0.211,
            l = 0.982 - 0.192 * (k / 5) ** 4
          box(metal, [d * 0.52, y, 0.662], l, 0.081, 0.107, stem)
        }
        cyl(metal, [d * 1.25, -0.72, 0], 0.225, 0.42, 'x', stem)
        cyl(black, [d * 1.48, -0.72, 0], 0.16, 0.053, 'x', stem)
        box(metal, [d * 1.265, -1.15, 0], 0.136, 1.063, 0.24, stem)
      }
      box(metal, [0, 0, 0.711], 0.188, 2.623, 0.133, stem)
      cyl(black, [0, -0.62, 0.817], 0.272, 0.092, 'z', stem)
      ring(metal, [0, -0.62, 0.868], 0.25, 0.028, 'z', stem)
      cyl(m, [0, -0.62, 0.883], 0.156, 0.053, 'z', stem)
      tube(
        metal,
        [
          [-1.266, -1.61, 0],
          [-1.1, -1.91, 0],
          [0, -1.963, 0],
          [1.1, -1.91, 0],
          [1.266, -1.61, 0],
        ],
        0.098,
        stem,
      )
      tube(
        black,
        [
          [0.61, -1.35, -0.23],
          [0.74, -2.13, 0],
          [0.45, -2.61, 0.22],
          [0.26, -3.14, 0.12],
          [0.65, -5.36, -0.32],
          [0.3, -7.52, 0.62],
        ],
        0.069,
        stem,
      )
      cyl(iron, [0, -2.21, 0], 0.284, 0.52, 'y', stem)
      cyl(m, [0, -2.35, 0], 0.293, 0.087, 'y', stem)
      cyl(metal, [0, -5.86, 0], 0.128, 6.94, 'y', stem)
      cyl(black, [0, -5.87, 0], 0.168, 4.67, 'y', stem)
      slots.push({ halo, halo2, light, stem, m, side, out, ticks })
    }
    return {
      shots: [
        ['Quartet', 0, 0.055, 1, 0, 0, 0],
        ['Capsules', 0.36, -0.09, 1.6, 0, 0.59, 0.35],
        ['Lateral', 1.12, 0.03, 1.14, 0, 0, 0],
        ['Central', -0.09, 0.22, 2.1, -1.85, 0.52, 1],
      ],
      span: 16.65,
      height: 8.6,
      animate(t) {
        const list = sounding(tracks[0], t),
          level = power(tracks[0], t)
        slots.forEach(({ halo, halo2, light, stem, m, side, out, ticks }, i) => {
          const muted = (frame.register ?? -1) >= 0 && i !== frame.register
          out.scale.setScalar(muted ? 0.76 : 1)
          out.position.z = (i === 1 || i === 2 ? 1 : -1) - (muted ? 2 : 0)
          const ev = list.find((a) => a.line === i && ((frame.register ?? -1) < 0 || frame.register === i)),
            amp = ev ? Math.min(1, ev.v / 100) * level : 0
          const pitch = ev ? ev.pitch + bendAt(ev, t - ev.t) : 0
          ticks.forEach((bar, j) => {
            const phase = tau * (j / ticks.length - pitch / 12)
            const accent = Math.pow(0.5 + 0.5 * cos(phase), 21)
            bar.scale.y = 0.044 + amp * (0.09 + accent * 0.64)
          })
          halo.scale.setScalar(1 + 0.18 * amp)
          halo2.scale.setScalar(1 + 0.27 * amp)
          m.emissiveIntensity = muted ? 0 : 0.38 + amp * 2.6
          light.material.opacity = muted ? 0.045 : 0.29 + 0.53 * amp
          stem.rotation.z = side * (0.105 + 0.025 * amp)
        })
      },
    }
  }
  function deck() {
    box(iron, [0, 0, 0], 11.5, 6.94, 1)
    box(blue, [0, 0, 0.51], 11.11, 6.63, 0.08)
    for (const x of [-5.27, 5.27])
      for (const y of [-3.06, 3.06]) {
        cyl(silver, [x, y, 0.573], 0.09, 0.065)
        box(iron, [x, y, 0.611], 0.13, 0.022, 0.01).rotation.z = 0.73
      }
    tube(
      coal,
      [
        [-5.07, 0.5, 0.803],
        [-4.64, -1.15, 0.803],
        [-3.68, -1.9, 0.803],
        [0, -1.77, 0.803],
        [3.68, -1.9, 0.803],
        [4.64, -1.15, 0.803],
        [5.07, 0.5, 0.803],
      ],
      0.045,
    )
    box(iron, [0, -1.64, 0.82], 1.58, 0.44, 0.24)
    box(silver, [0, -1.6, 0.96], 1.32, 0.2, 0.03)
    for (let j = -4; j <= 4; j++) box(black, [j * 0.136, -1.6, 0.98], 0.056, 0.15, 0.012)
    const reels = []
    for (const d of [-1, 1]) {
      box(mahogany, [d * 5.8, 0, 0], 0.24, 7.12, 1.21)
      const g = group()
      g.position.set(d * 2.81, 0.7, 0.66)
      cyl(black, [0, 0, 0], 2.39, 0.23, 'z', g)
      for (let j = 0; j < 4; j++) ring(iron, [0, 0, 0.136], 1.9 + j * 0.087, 0.012, 'z', g)
      ring(silver, [0, 0, 0.23], 2.355, 0.078, 'z', g)
      for (let k = 0; k < 6; k++) {
        const a = (k * tau) / 6
        cyl(iron, [0.58 * cos(a), 0.58 * sin(a), 0.305], 0.063, 0.04, 'z', g)
        cyl(silver, [1.96 * cos(a), 1.96 * sin(a), 0.27], 0.056, 0.03, 'z', g)
        box(silver, [1.25 * cos(a), 1.25 * sin(a), 0.21], 2.19, 0.49, 0.071, g).rotation.z = a
      }
      cyl(silver, [0, 0, 0.23], 0.75, 0.125, 'z', g)
      cyl(gold, [0, 0, 0.41], 0.25, 0.24, 'z', g)
      cyl(iron, [d * 3.69, -2.32, 0.7], 0.37, 0.33)
      cyl(silver, [d * 3.69, -2.32, 0.88], 0.28, 0.08)
      box(black, [d * 3.69, -2.17, 0.928], 0.042, 0.23, 0.022)
      for (let j = -5; j <= 5; j++)
        box(
          black,
          [d * 3.69 + 0.48 * sin(j * 0.43), -2.32 + 0.48 * cos(j * 0.43), 0.568],
          0.024,
          0.08,
          0.018,
        ).rotation.z = -j * 0.43
      box(black, [d * 1.45, -2.41, 0.67], 2.3, 0.92, 0.17)
      reels.push({
        g,
        lamps: Array.from({ length: 12 }, (_, i) => {
          const m = glow()
          m.color.set(i > 9 ? 0x4c1714 : 0x0e3028)
          m.emissive.set(i > 9 ? 0xff422a : 0x3cffc6)
          box(m, [d * 1.45 + i * 0.17 - 0.94, -2.41, 0.82], 0.102, 0.39, 0.07).userData.finish = 'meter'
          return m
        }),
      })
    }
    return {
      shots: [
        ['Recorder', -0.21, 0.18, 1, 0, 0, 0],
        ['Levels', 0, -0.3, 2.3, 0, -2, 0.63],
        ['Reel', 0.54, 0.24, 2, 2.82, 0.68, 0.58],
        ['Front', 0, 0, 1, 0, 0, 0],
      ],
      span: 15,
      height: 9.4,
      animate(t) {
        const level = power(tracks[5], t)
        reels.forEach(({ g, lamps }) => {
          g.rotation.z = t * 2.15 * frame.motion
          lamps.forEach((m, i) => (m.emissiveIntensity = i < 12 * level ? 1 : 0))
        })
      },
    }
  }
  function kit() {
    const parent = root
    const pieces = [
      [36, 0, -1.38, 0, 0.69, 0.07],
      [38, -3.42, -0.65, 1.72, 0.435, 1.05],
      [47, 0.32, 1.54, 0.83, 0.469, 0.52],
      [42, -5.1, 0.85, 0.19, 0.52, 1.29],
      [49, 4.07, 1.72, 0.36, 0.644, 1.13],
      [55, 0, 1.52, -3, 0.78, 0.01],
    ].map(([p, x, y, z, size, rot]) => {
      root = group(parent)
      root.scale.setScalar(size)
      root.rotation.x = -rot
      root.position.set(x, y, z)
      const obj = percussion(p, true)
      return { p, root, obj, m: { part: tracks[4].part.filter((e) => e.pitch === p) } }
    })
    root = parent
    const strokes = [[], []]
    let flip = 0
    for (const e of tracks[4].part) {
      if (![38, 42, 47, 49].includes(e.pitch)) continue
      let j = e.pitch === 42 ? 0 : e.pitch === 49 ? 1 : e.pitch === 38 ? 1 : flip++ % 2
      if (e.t - (strokes[j].at(-1)?.t ?? -1) < 0.058) j = 1 - j
      strokes[j].push(e)
    }
    const stickArms = strokes.map((events, j) => {
      if (!events.length) return () => {}
      const d = j ? 1 : -1
      const handle = group(),
        end = ball(ivory, [0, 0, 0], 0.124),
        set = stick(warm, [0, 0, 0], [0, 1, 0], 0.066)
      grip(handle, 0, 0, 0)
      handle.scale.setScalar(0.57)
      const arm = stick(iron, [0, 0, 0], [0, 1, 0], 0.185)
      function aim(e) {
        return new V(
          ...{
            38: [-3.35, -0.51, 1.81],
            47: [0.33, 1.7, 0.96],
            42: [-4.96, 1.03, 0.67],
            49: [3.82, 1.81, 0.985],
          }[e.pitch],
        )
      }
      return (t) => {
        const at = upper(events, t)
        const prev = events[Math.max(0, at - 1)],
          next = events[Math.min(at, events.length - 1)]
        const a = clamp((t - prev.t) / Math.max(0.015, next.t - prev.t))
        const target = aim(prev).lerp(aim(next), smooth(a))
        const lift =
          smooth(Math.min(Math.abs(t - prev.t), Math.abs(t - next.t)) / 0.108) *
          (0.53 + (0.6 * (prev.v + next.v)) / 254)
        target.y += 0.68 * lift
        target.z += 0.61 * lift
        const hand = pt(d * 2.6 + 0.49 * target.x, target.y * 0.68 - 0.43, target.z + 2.4)
        handle.position.copy(hand)
        handle.rotation.z = -d * 0.65
        end.position.copy(target)
        set(hand.toArray(), target.toArray())
        arm(hand.toArray(), [d * 4.7, -3.4, 5.8])
      }
    })
    const pedal = group()
    pedal.position.set(0, -3.55, 1.16)
    stick(silver, [0, 0, 0], [0, 2.03, -0.84], 0.052, pedal)
    ball(ivory, [0, 2.03, -0.84], 0.24, 0.24, 0.24, pedal)
    box(iron, [0, -3.71, 1.64], 0.74, 0.13, 1.76)
    for (const [d, y] of [
      [1, 1.72],
      [-1, 0.82],
    ]) {
      const x = d > 0 ? 4.08 : -5.1
      stick(silver, [x, y - 0.23, 0.17], [x, -3.37, 0.17], 0.055)
      for (let i = 0; i < 3; i++)
        stick(
          silver,
          [x, -2.48, 0.17],
          [x + 1.13 * sin((tau * i) / 3), -3.82, 0.17 + cos((tau * i) / 3)],
          0.046,
        )
    }
    return {
      shots: [
        ['Kit', 0.06, 0.24, 1, 0, 0, 0],
        ['Snare', -0.61, 0.76, 1.84, -3.1, 0, 1],
        ['Cymbals', 0.54, 0.58, 1.71, 3.36, 1.66, 0.82],
        ['Top', 0, 1.31, 1, 0, 0, 0],
      ],
      span: 18.1,
      height: 10.8,
      animate(t) {
        for (const hit of stickArms) hit(t)
        const beat = activePart(pieces[0].m, t)
        pedal.rotation.x = 0.55 * (1 - Math.exp(-Math.abs(beat.age) * 18))
        for (const a of pieces) {
          a.root.visible = a.p !== 55 || sounding(a.m, t).length > 0
          a.obj.animate(t, activePart(a.m, t))
        }
      },
    }
  }

  return (i, piece) => {
    const m = tracks[i],
      track = piece ? { part: m.part.filter((e) => e.pitch === piece) } : m
    root = group(scene)
    const rig = piece
      ? percussion(piece)
      : [choir, () => keyboard(root, m), () => guitar('lead'), () => guitar('ebass'), kit, deck][i]()
    const refresh = batchHardware(root)
    return {
      ...rig,
      root,
      animate(f) {
        frame = f

        rig.animate(f.t, activePart(track, f.t))
        refresh()
      },
    }
  }
}
