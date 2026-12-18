import * as T from 'three'
import type { XYZ } from '../scenes/hallLight.ts'
import { pi, tau, clamp, gold, silver, iron } from '../scenes/hallLight.ts'
import { Bench, V, mount, slice, colors, cyan, scarlet, glowColor } from './worldBench'

const radius = 2.1
const center = new V(0, 2.67, 0)
function latLon(latitude: number, longitude: number, r = radius) {
  const phi = (latitude * pi) / 180,
    theta = ((longitude + 31) * pi) / 180
  return new V(
    r * Math.sin(theta) * Math.cos(phi),
    r * Math.sin(phi),
    r * Math.cos(theta) * Math.cos(phi),
  ).add(center)
}
// Schematic low-resolution coastlines. No geographic or routing lookup at runtime.
const coasts = [
  '-168,66 -151,71 -134,70 -118,73 -103,75 -90,73 -81,70 -85,58 -75,61 -64,60 -56,50 -67,46 -75,39 -81,31 -81,25 -86,30 -98,27 -97,20 -90,19 -88,22 -86,16 -82,9 -77,8 -84,8 -93,16 -104,18 -112,30 -113,26 -118,32 -124,41 -124,49 -134,53 -148,60 -155,56 -164,55 -160,61 -166,62',
  '-79,9 -74,11 -68,11 -60,8 -53,3 -50,0 -41,-2 -34,-7 -36,-11 -39,-14 -40,-20 -46,-24 -50,-26 -54,-33 -57,-35 -59,-39 -64,-41 -66,-47 -69,-52 -65,-55 -71,-55 -75,-48 -74,-43 -72,-34 -70,-28 -70,-18 -77,-11 -81,-5 -80,0 -77,3',
  '-52,60 -44,60 -39,65 -28,70 -22,72 -16,79 -22,83 -43,84 -58,82 -67,76 -61,71',
  '-9,36 -4,36 0,38 6,42 11,44 16,38 18,40 14,44 21,39 23,36 26,40 30,42 34,46 39,47 35,41 28,40 29,36 35,36 36,32 43,24 49,26 52,28 57,27 62,25 66,25 70,21 77,8 81,9 88,22 91,23 98,17 102,4 104,3 101,15 109,10 109,19 120,24 120,31 123,35 120,38 125,40 128,34 131,39 130,43 138,46 141,53 143,58 155,59 159,52 163,55 161,63 173,64 179,70 151,72 135,72 123,74 103,78 82,73 61,70 52,68 38,66 42,69 33,70 28,71 18,69 10,64 5,60 6,56 12,56 16,61 21,65 24,60 19,54 15,54 9,55 8,57 6,56 5,53 0,50 -5,49 -1,46 -2,43 -9,43',
  '-17,14 -16,24 -10,30 -6,35 4,37 10,37 12,33 20,32 26,31 33,31 35,26 43,13 51,12 50,7 44,0 41,-4 40,-14 35,-20 33,-27 28,-33 20,-35 16,-30 12,-18 13,-10 10,-2 9,5 2,6 -6,5 -12,8',
  '35,29 38,28 46,22 51,24 57,24 59,20 55,16 45,12 42,14',
  '113,-22 118,-19 126,-14 134,-13 139,-17 143,-10 146,-17 153,-26 151,-34 144,-39 137,-35 130,-32 120,-34 115,-34',
  '43,-16 50,-12 49,-21 45,-26 43,-24',
  '-6,50 0,51 1,53 -3,55 -3,58 -6,58 -5,54',
  '-10,51 -7,52 -6,55 -9,55',
  '-24,64 -21,66 -14,66 -13,64 -19,63',
  '-85,22 -79,22 -75,20 -78,20',
  '131,32 135,34 140,36 142,40 139,41 136,36 132,35',
  '97,5 105,-4 116,-8 122,-8 114,-6 104,-1',
  '108,1 116,7 120,2 117,-4 110,-3',
  '170,-35 178,-38 175,-41 168,-46 165,-45',
]
function coastPoints() {
  const c = document.createElement('canvas')
  c.width = 720
  c.height = 360
  const g = c.getContext('2d')!
  for (const polygon of coasts) {
    g.beginPath()
    for (const coords of polygon.split(' ')) {
      const [lon, lat] = coords.split(',').map(Number)
      g.lineTo((lon + 180) * 2, (90 - lat) * 2)
    }
    g.closePath()
    g.fill()
  }
  const image = g.getImageData(0, 0, 720, 360).data
  const points: number[] = [],
    color: number[] = []
  for (let j = 0; j < 360; j += 2) {
    const lat = 90 - j * 0.5,
      step = 1 / Math.max(0.13, Math.cos((lat * pi) / 180))
    for (let x = 0; x < 360; x += step) {
      const i = Math.floor(x * 2) + j * 720
      if (image[i * 4 + 3] < 100) continue
      points.push(...latLon(lat, x - 180, radius + 0.015).toArray())
      const edge = [-1, 1, 720, -720].some((s) => !image[(i + s) * 4 + 3])
      color.push(...(edge ? [0.52, 0.89, 1] : [0.046, 0.408, 0.72]))
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  return new T.Points(
    geo,
    new T.PointsMaterial({ vertexColors: true, size: 0.041, transparent: true, opacity: 0.92 }),
  )
}

export function network() {
  const h = new Bench(),
    base = h.root
  h.scene.background = new T.Color(0x02050d)
  const body = new T.Mesh(
    new T.SphereGeometry(radius, 86, 64),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 n,v;void main(){
 float edge=1.-clamp(dot(normalize(n),normalize(v)),0.,1.);
 vec3 c=vec3(.016,.065,.124)+vec3(.03,.42,.78)*pow(edge,2.4)+vec3(.34,.68,1.)*pow(edge,10.);
 gl_FragColor=vec4(c,1.);
 }`,
    }),
  )
  body.position.copy(center)
  h.scene.add(body, coastPoints())
  const glow = new T.Mesh(
    new T.SphereGeometry(radius * 1.13, 64, 48),
    new T.ShaderMaterial({
      side: T.BackSide,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 n,v;void main(){float r=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(.07,.46,1.,.51*smoothstep(.04,.46,r));}`,
    }),
  )
  glow.position.copy(center)
  h.scene.add(glow)
  for (let k = 0; k < 12; k++) {
    const ring = h.ring(base, center.toArray(), radius + 0.006, [0x1e648f, 0.07, 0.24], 'fine')
    ring.scale.z = 0.17
    ring.rotation.y = (pi * k) / 12
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const r = radius * Math.cos((lat * pi) / 180)
    h.ring(
      base,
      [0, center.y + radius * Math.sin((lat * pi) / 180), 0],
      r,
      [0x105688, 0.17, 0.18],
      'fine',
      'y',
    )
  }
  const support = h.group(base, center.toArray())
  support.rotation.z = -0.41
  h.ring(support, [0, 0, 0], 2.51, iron)
  h.ring(support, [0, 0, 0], 2.55, [0x247991, 0.21, 0.56], 'fine')
  for (let i = 0; i < 144; i++) {
    const a = (i * tau) / 144
    h.part(
      support,
      'box',
      i % 6 ? iron : cyan,
      [2.458 * Math.cos(a), 2.458 * Math.sin(a), 0],
      [i % 6 ? 0.061 : 0.127, 0.014, 0.024],
      [0, 0, a],
    )
  }
  for (const side of [-1, 1]) h.rod(support, [0, 2.1 * side, 0], [0, 2.55 * side, 0], 0.043, silver)
  const destination = latLon(-23, -46, radius + 0.052)
  const receiver = h.group(base, destination.toArray(), true)
  h.part(receiver, 'bevel', gold, [0, 0, 0], [0.17, 0.13, 0.17])
  h.spark(receiver, [0, 0, 0.076], 1.13, 0xffb541, 0.94)
  const pulse = h.ring(receiver, [0, 0, 0.09], 0.24, cyan)
  // Endpoints in Europe, North America, Africa and South America route to São Paulo.
  const paths = [
    [51, -1],
    [40, -9],
    [41, -74],
    [29, -95],
    [6, 3],
    [-33, 19],
  ].map(([lat, lon], i) => {
    const src = latLon(lat, lon, radius + 0.07)
    const hub = h.group(base, src.toArray(), true)
    const chassis = h.part(hub, 'bevel', glowColor(i), [0, 0, 0], [0.129, 0.11, 0.124])
    h.spark(hub, [0, 0, 0.04], 0.74, colors[i], 0.57)
    for (let j = 0; j < 3; j++) h.part(hub, 'box', silver, [(j - 1) * 0.077, 0.094, 0], [0.04, 0.12, 0.09])
    const warning = h.group(hub, [0, 0, 0.11], true)
    for (const s of [-1, 1])
      h.part(warning, 'box', scarlet, [0, 0, 0], [0.28, 0.045, 0.032], [0, 0, s * 0.78])
    const paths = [0, 1].map((which) => {
      const d = src.clone().sub(center),
        end = destination.clone().sub(center)
      const normal = d.clone().cross(end).normalize()
      const coords = Array.from({ length: 49 }, (_, j) => {
        const u = j / 48,
          wave = Math.sin(pi * u)
        return d
          .clone()
          .lerp(end, u)
          .addScaledVector(normal, wave * (which ? 0.98 : 0))
          .normalize()
          .multiplyScalar(radius + 0.07 + wave * (which ? 0.85 : 0.31 + i * 0.037))
          .add(center)
      })
      const curve = new T.CatmullRomCurve3(coords)
      const mat = new T.MeshBasicMaterial({
        color: which ? 0xa0ff97 : colors[i],
        transparent: true,
        opacity: 0.74,
      })
      const tube = new T.Mesh(new T.TubeGeometry(curve, 44, which ? 0.009 : 0.006, 5), mat)
      h.scene.add(tube)
      const relay = h.group(base, curve.getPointAt(0.52).toArray(), true)
      h.part(relay, 'bevel', which ? cyan : glowColor(i), [0, 0, 0], [0.092, 0.092, 0.092], [0.55, 0.74, 0.4])
      return { curve, mat, tube, relay }
    })
    return { paths, warning, chassis }
  })
  const packets = Array.from({ length: 80 }, () => {
    const node = h.group(base, [0, 0, 0], true)
    h.part(node, 'bead', cyan, [0, 0, 0], [0.047, 0.045, 0.045])
    h.spark(node, [0, 0, 0], 0.54, 0xadffff, 0.88)
    const failed = h.group(node, [0, 0, 0], true)
    h.part(failed, 'box', scarlet, [0, 0, 0], [0.095, 0.095, 0.095])
    h.spark(failed, [0, 0, 0], 0.69, 0xff4422, 1.8)
    return { node, failed }
  })
  return mount(h, (f, data) => {
    paths.forEach(({ paths, warning, chassis }, i) => {
      const broken = data.fault === 1 + Math.floor(i / 2)
      warning.scale.setScalar(broken ? 1 : 0.00001)
      chassis.emission = broken ? 0.01 : 1
      paths.forEach(({ mat, tube, relay }, k) => {
        tube.visible = k === 0 || (broken && data.backup)
        if (k === 0) mat.color.setHex(broken ? 0xff3944 : colors[i])
        mat.opacity = broken && k === 0 ? 0.23 : 0.76
        relay.scale.setScalar(tube.visible ? 1 : 0.00001)
      })
    })
    let j = 0,
      impact = 0
    for (const e of slice(data.events, f.t, 0.62, 2.5)) {
      if (e.time <= f.t && !e.disabled) impact = Math.max(impact, Math.exp(-10 * (f.t - e.time)))
      if (j >= packets.length || e.launch > f.t || e.time < f.t || (e.disabled && !e.lost)) continue
      const u = clamp((f.t - e.launch) / Math.max(0.001, e.time - e.launch))
      if (e.lost && u > 0.65) continue
      const { node, failed } = packets[j++]
      const curve = paths[e.route].paths[+e.alternate].curve
      curve.getPointAt(e.lost ? Math.min(u, 0.52) : u, node.position)
      node.scale.setScalar(0.57 + e.velocity / 135)
      failed.scale.setScalar(e.lost && u > 0.45 ? 1.4 : 0.00001)
    }
    for (; j < packets.length; j++) packets[j].node.scale.setScalar(0.00001)
    pulse.scale.setScalar(0.117 + 0.23 * (1 - impact))
    pulse.emission = impact * 2.75
    const slow = f.t * f.motion
    h.cameraRig(
      f,
      center,
      8.79 - 2.56 * clamp((1.15 - f.aspect) * 1.6),
      0.113 * Math.cos(slow * 0.23),
      0.11 + 0.044 * Math.sin(slow * 0.19),
      41,
    )
  })
}
