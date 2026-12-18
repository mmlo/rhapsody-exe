import * as THREE from 'three'
import { smooth, upper } from './score'
export function keyboard(scene, piano) {
  const white = [0, 2, 4, 5, 7, 9, 11],
    black = (n) => !white.includes(n % 12)
  function keyX(n) {
    return Math.floor((n - 60) / 12) * 7 + [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6][n % 12]
  }
  // Key groups are built from actual attacks. Keep held notes across attack groups.
  const attacks = [],
    chordList = [],
    plans = []
  for (const e of piano.part) {
    if (!attacks.length || e.t - attacks.at(-1) > 0.063) {
      attacks.push(e.t)
      chordList.push((chordList.at(-1) || []).filter((x) => x.t + x.d > e.t + 0.06))
    }
    chordList.at(-1).push(e)
  }
  function plan(i, left) {
    const slot = 2 * i + Number(left)
    if (plans[slot]) return plans[slot]
    const notes = (chordList[i] ?? [])
      .filter((e) => (left ? e.pitch < 55 : e.pitch >= 55))
      .sort((a, b) => a.pitch - b.pitch)
      .slice(0, 5)
    const targets = Array(5).fill(null)
    let x = left ? -8 : 4
    if (notes.length) {
      const lo = keyX(notes[0].pitch),
        hi = keyX(notes.at(-1).pitch)
      x = (lo + hi) * 0.5
      notes.forEach((ev, q) => {
        const j = notes.length === 1 ? 2 : Math.round((q * 4) / (notes.length - 1))
        targets[left ? 4 - j : j] = ev
      })
    } else if (i > 0) x = plan(i - 1, left).x
    return (plans[slot] = { x, targets })
  }
  function pose(i, left, j) {
    const hand = plan(i, left),
      ev = hand.targets[j],
      side = left ? -1 : 1
    let x = hand.x + side * [-1.55, -0.68, 0, 0.73, 1.46][j]
    if (ev) x = keyX(ev.pitch)
    else if (hand.targets[4]) x = hand.x + side * (j - 2) * 0.98
    const dark = ev && black(ev.pitch)
    return [x, ev ? (dark ? 0.56 : 0.06) : 1.1, dark ? 0.05 : [2.2, 1.25, 1, 1.15, 1.6][j]]
  }

  const T = THREE,
    V = T.Vector3
  const material = (c, r = 0.5, m = 0.2) =>
    new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
  const brass = material(0xd79951, 0.31, 0.48),
    iron = material(0x27262c, 0.32, 0.5),
    graphite = material(0x363940, 0.39, 0.5),
    red = material(0x94222b),
    onyx = material(0x111014, 0.24),
    pearl = material(0xe4c796, 0.42, 0.24)
  const cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 16, 12),
    cy = new T.CylinderGeometry(1, 1, 1, 12)
  function mesh(geo, mat, x, y, z, sx, sy, sz, cast = false) {
    const a = new T.Mesh(geo, mat)
    a.position.set(x, y, z)
    a.scale.set(sx, sy, sz)
    scene.add(a)
    a.receiveShadow = true
    a.castShadow = cast
    return a
  }
  function box(mat, ...a) {
    return mesh(cube, mat, ...a)
  }
  box(onyx, 0, -1.24, 0, 60, 1, 10)
  box(iron, 0, -0.94, 3.65, 60, 0.48, 0.75)
  box(brass, 0, -0.76, 3.98, 60, 0.052, 0.06)
  box(red, 0, 0.08, -3.15, 60, 0.23, 0.21)
  box(onyx, 0, 0.55, -4.25, 60, 1.7, 1.92)
  box(brass, 0, 1.41, -3.52, 60, 0.05, 0.07)
  box(iron, 0, 0.1, -12, 60, 1, 14)
  for (let i = -6; i <= 6; i++) box(brass, i * 5, 0.72, -12, 0.34, 0.28, 13)
  box(graphite, 0, 1.24, -4.5, 60, 0.31, 0.62)
  box(brass, 0, 2.3, -5, 60, 0.24, 0.24)
  box(brass, 0, 2.3, -13, 60, 0.25, 0.4)
  const levers = new Map()
  for (let n = 21; n <= 108; n++) {
    const x = ((n - 60) * 7) / 12,
      mechanism = new T.Group()
    mechanism.position.set(x, 1.18, -4.5)
    scene.add(mechanism)
    function part(mat, z, w, h, d, y = 0) {
      const obj = box(mat, 0, y, z, w, h, d, true)
      mechanism.add(obj)
    }
    part(pearl, -1.57, 0.131, 0.12, 3.23)
    part(brass, -3.09, 0.29, 0.48, 0.38, 0.08)
    part(red, -3.12, 0.345, 0.22, 0.43, 0.35)
    part(pearl, -3.12, 0.35, 0.14, 0.42, 0.49)
    const stringMat = material(n < 55 ? 0xdba26a : 0xd1c8af, 0.27, 0.65)
    const line = box(stringMat, x, 2.45, -9, 0.041, 0.039, 8)
    line.userData.finish = 'wire'
    levers.set(n, [mechanism, line])
  }
  const keyMap = new Map()
  for (let n = 21; n <= 108; n++) {
    const x = keyX(n),
      dark = black(n)
    const mat = material(dark ? 0x17171b : 0xe9e4d6, dark ? 0.29 : 0.38, 0.08)
    const key = box(
      mat,
      x,
      dark ? 0.231 : -0.394,
      dark ? -1.05 : 0,
      dark ? 0.578 : 0.958,
      dark ? 0.55 : 0.765,
      dark ? 4.02 : 6.3,
      dark,
    )
    key.userData.finish = dark ? 'ebony' : 'ivory'
    keyMap.set(n, key)
  }

  function bar(mat) {
    const b = mesh(cy, mat, 0, 0, 0, 1, 1, 1, true)
    return (p, q, r) => {
      b.position.copy(p).lerp(q, 0.5)
      b.scale.set(r, p.distanceTo(q), r)
      b.quaternion.setFromUnitVectors(new V(0, 1, 0), q.clone().sub(p).normalize())
    }
  }
  function joint(mat, r) {
    const o = mesh(sphere, mat, 0, 0, 0, r, r, r, true)
    return (p) => o.position.copy(p)
  }
  function hand(left) {
    const metal = left ? material(0x7896a7, 0.3, 0.45) : pearl
    const palm = mesh(sphere, graphite, 0, 0, 0, 1.7, 0.54, 1.43, true)
    const cuff = bar(brass),
      wrist = bar(iron),
      cap = mesh(sphere, metal, 0, 0, 0, 1.43, 0.35, 1.22, true)
    const fingers = Array.from({ length: 5 }, (_, j) => {
      const links = [bar(metal), bar(metal), bar(metal)],
        balls = [joint(brass, 0.29), joint(iron, 0.254), joint(iron, 0.22), joint(onyx, 0.19)]
      return (p, q) => {
        const dir = q.clone().sub(p),
          dist = dir.length()
        const normal = new V(0, 1, 0).addScaledVector(dir, -dir.y / dist ** 2).normalize()
        const lift = Math.sqrt(Math.max(0.08, (j === 0 ? 3.35 : 4.05) ** 2 - dist ** 2)) * 0.33
        const v = [
          p,
          p.clone().lerp(q, 0.45).addScaledVector(normal, lift),
          p
            .clone()
            .lerp(q, 0.78)
            .addScaledVector(normal, lift * 0.61),
          q,
        ]
        balls.forEach((fn, k) => fn(v[k]))
        links.forEach((fn, k) => fn(v[k], v[k + 1], 0.228 - k * 0.026))
      }
    })
    return (t, i, next, a, down) => {
      const h = plan(i, left),
        h2 = plan(next, left),
        x = h.x + (h2.x - h.x) * a
      const y = 2.18 - 0.31 * down + 0.29 * Math.sin(a * Math.PI),
        side = left ? -1 : 1
      palm.position.set(x, y, 4.9)
      cap.position.set(x, y + 0.32, 4.95)
      const base = new V(x, y, 5.5),
        end = new V(x + side * 1.35, y + 0.32, 11)
      wrist(base, end, 0.72)
      cuff(base, base.clone().lerp(end, 0.2), 0.83)
      fingers.forEach((f, j) => {
        const p = new V(
          x + side * [-1.1, -0.72, 0, 0.7, 1.29][j],
          y,
          j === 0 ? 4.97 : 4.04 + Math.abs(2 - j) * 0.17,
        )
        const q = new V(...pose(i, left, j)).lerp(new V(...pose(next, left, j)), a)
        const ev = h.targets[j],
          reach = ev ? keyDrop(ev, t) : 0
        q.y +=
          0.18 +
          (ev ? 0.7 * (1 - reach) : 0) +
          Math.sin(a * Math.PI) * 0.67 -
          reach * (ev && black(ev.pitch) ? 0.19 : 0.33)
        f(p, q)
      })
    }
  }

  for (let i = 0; i < attacks.length; i++) {
    plan(i, true)
    plan(i, false)
  }
  const hands = [hand(true), hand(false)]
  const info = {
    shots: [
      ['Keyboard', -0.12, 0.86, 1, 0, 0.8, -1],
      ['Top', 0, 1.51, 1, 0, 0.8, -2],
      ['Right', 0.45, 0.62, 1.65, 0, 0.9, 1],
      ['Left', -0.37, 0.65, 1.65, 0, 0.9, 1],
      ['Action', 0.23, 0.47, 2.08, 2, 1.8, -7],
    ],
    span: 66,
    height: 29,
    animate(t) {
      if (!attacks.length) {
        hands.forEach((fn) => fn(t, 0, 0, 0, 0))
        return
      }
      let i = Math.max(0, upper(attacks, t) - 1)
      const next = Math.min(attacks.length - 1, i + 1),
        a = next === i ? 0 : smooth((t - attacks[next] + 0.092) / 0.092)
      const down = keyDrop(chordList[i][0], t)
      for (const [n, key] of keyMap) {
        const ev = chordList[i].findLast((e) => e.pitch === n && e.t + e.d > t),
          k = ev ? keyDrop(ev, t) : 0
        const [mechanism, string] = levers.get(n),
          age = ev ? t - ev.t : -1
        const strike = smooth((age + 0.061) / 0.061) * (1 - 0.55 * smooth(age / 0.09))
        mechanism.rotation.x = strike * 0.232
        const energy = age >= 0 && ev ? (Math.exp(-age * 0.98) * ev.v) / 74 : 0
        string.position.x = ((n - 60) * 7) / 12 + 0.086 * energy * Math.sin(2 * Math.PI * 7 * age)
        string.material.emissive.setHex(0xff910b)
        string.material.emissiveIntensity = energy * 2
        string.scale.x = 0.041 + energy * 0.09
        key.rotation.x = k * (black(n) ? 0.065 : 0.072)
        key.position.y = (black(n) ? 0.231 : -0.394) - (black(n) ? 0.13 : 0.215) * k
        key.material.emissive.setHex(n < 55 ? 0x2699bf : 0xe07b14)
        key.material.emissiveIntensity = k * 0.63
      }
      hands.forEach((fn) => fn(t, i, next, a, down))

      info.shots[2][4] = plan(i, false).x * (1 - a) + plan(next, false).x * a
      info.shots[3][4] = plan(i, true).x * (1 - a) + plan(next, true).x * a
    },
  }
  return info
  function keyDrop(e, t) {
    return smooth((t - e.t + 0.063) / 0.063) * smooth((e.t + e.d - t) / Math.min(0.14, e.d * 0.5))
  }
}
