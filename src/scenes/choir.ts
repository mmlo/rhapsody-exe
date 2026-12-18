import * as T from 'three'
import { choirActivity } from './worldEvents.ts'
import type { Frame } from '../types'
import { Hall, V, pi, tau, gold, glow, basalt, slate, moon, aurora, rng, smooth } from './hallLight.ts'
import type { XYZ, Finish } from './hallLight.ts'

const stainedGlass = `
varying vec2 v;
uniform float chord[12];
uniform float energy;
uniform float fracture;
float line(float x,float w){
 float edge=max(fwidth(x)*.7,.001);
 return 1.-smoothstep(w-edge,w+edge,abs(x));
}
void main(){
 vec2 p=2.*v-1.;
 float r=length(p);
 if(r>1.) discard;
 float a=(atan(p.y,p.x)+3.141593)*1.909859;
 float pitch=chord[int(min(11.,floor(a)))];
 float sector=(fract(a)-.5)*.523599;
 vec2 q=r*vec2(cos(sector),sin(sector));
 float petal=length((q-vec2(.538,0.))*vec2(1.,3.1));
 float bead=length(q-vec2(.857,0.));
 float d=length(vec2(q.x-.84,abs(q.y)-.166));
 float bars=line(r-.97,.016)+line(r-.946,.004)+line(r-.749,.008)+line(r-.756,.012);
 bars+=line(r-.334,.014)+line(r-.29,.013)+line(petal-.208,.012)+line(petal-.174,.009);
 bars+=line(bead-.086,.009)+line(d-.056,.007)+line(q.y,.006)*step(.31,r)*step(r,.75);
 float lead=line(fract(a*2.)-.5,.023)+line(fract(r*13.)-.5,.049);
 bars+=line(r-.258,.016)+line(r-.13,.014)+line(r-.067,.011);
 float star=line(r-.16-.053*cos(a*3.141593),.01);
 vec3 violet=vec3(.077,.019,.83),cyan=vec3(.12,.56,1.5), fire=vec3(1.71,.54,.075);
 vec3 glass=mix(violet,cyan,.5+.5*cos(61.*r+sin(a*6.283185)*3.));
 glass=mix(glass,fire,.9*step(.648,sin(r*31.+sin(a*12.56637))));
 glass*=.58+pitch*.89;
 glass+=vec3(1.,.5,.14)*(.025+star);
 glass*=.75+.25*cos(83.*r+sin(a*6.28));
 glass*=1.-.948*clamp(bars+lead,0.,1.);
 glass+=vec3(1.,.68,.31)*exp(-r*36.)*5.;
 gl_FragColor=vec4(glass*(1.-smoothstep(.21,.90,fracture))*(.48+energy*.48),1.);
 #include <colorspace_fragment>
}`

function lightWell(h: Hall) {
  const values = new Float32Array(12)
  const rose = new T.ShaderMaterial({
    uniforms: { fracture: h.uniforms.fracture, chord: { value: values }, energy: { value: 0 } },
    vertexShader:
      'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: stainedGlass,
  })
  const geo = new T.PlaneGeometry(8, 8)
  for (const y of [1, -1]) {
    const o = new T.Mesh(geo, rose)
    o.position.set(0, y * 6, -22.5)
    if (y < 0) {
      const reflection = rose.clone()
      reflection.uniforms = rose.uniforms
      reflection.fragmentShader = stainedGlass.replace('vec4(glass*', 'vec4(glass*.32*')
      o.material = reflection
      o.rotation.z = pi
    }
    h.scene.add(o)
  }
  const g = h.group(h.root, [0, 6, -22.48])
  for (const r of [1.23, 1.34, 3, 3.84, 4.09, 4.31, 4.45])
    h.part(
      g,
      r === 4.09 ? 'band' : 'rim',
      r === 4.31 ? glow : r === 4.09 ? basalt : gold,
      [0, 0, 0.02],
      [r, r, r],
    )
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * tau) / 12
    h.part(g, 'rim', gold, [3.42 * Math.cos(a), 3.42 * Math.sin(a), 0.07], [0.342, 0.342, 0.342])
  }
  h.spark(g, [0, 0, 0.26], 13.1, 0x9388ff, 0.41)
  h.spark(g, [0, 0, 0.28], 3.9, 0xffcd7b, 0.66)
  h.spark(g, [0, 0, 0.28], 0.48, 0xffe3b3, 0.46, 16)
  // Discrete shafts diverge from the oculus. Depth testing naturally occludes them.
  const shafts = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { energy: rose.uniforms.energy },
    vertexShader:
      'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float energy;
  void main(){
    float k=pow(max(0.,1.-2.*abs(v.x-.5)),2.)*pow(v.y,.66);
    float alpha=k*(.077+.054*energy);
    gl_FragColor=vec4(.79,.71,1.,alpha);
  }`,
  })
  const light = new T.PlaneGeometry(1, 1)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = sign * (0.7 + i * 0.91)
      const origin = new V(x * 0.69, 6.51, -22.1),
        end = new V(x * 1.56, 0, -0.74 - i * 2.76)
      const axis = origin.clone().sub(end)
      const ray = new T.Mesh(light, shafts)
      ray.scale.set(1.68 - i * 0.33, axis.length(), 1)
      ray.position.copy(origin).lerp(end, 0.5)
      ray.quaternion.setFromUnitVectors(new V(0, 1, 0), axis.normalize())
      h.scene.add(ray)
    }
  }
  return (f: Frame, activity: ReturnType<typeof choirActivity>) => {
    for (let i = 0; i < 12; i++)
      values[i] = activity.color[i] + (activity.selected < 0 ? 0.34 * f.chroma[i] : 0)
    rose.uniforms.energy.value = f.rms * (activity.selected < 0 ? 1 : Math.min(1, activity.count))
  }
}

export function choir() {
  const h = new Hall(true)
  const rand = rng(8181)
  const rose = lightWell(h)
  const structure = h.group()
  const sideGlow: Finish = [0x7c7ff9, 0.26, 0.43]
  function rib(parent: T.Object3D, x: number, z: number, top: number, r: number, m: Finish) {
    const path: XYZ[] = [
      [x, 6, z],
      [x * 0.966, 7.2, z * 0.966],
      [x * 0.84, 8.47, z * 0.84],
      [x * 0.57, 9.75, z * 0.57],
      [x * 0.28, top - 0.86, z * 0.28],
      [0, top, 0],
    ]
    h.tube(parent, 'vault' + [x, z, top, r], path, r, m, 13)
  }
  const candles: ReturnType<Hall['spark']>[] = []
  for (let bay = 0; bay < 8; bay++) {
    const z = 7.5 - bay * 4.2
    const frame = h.group(structure, [0, 0, z])
    for (const sign of [-1, 1]) {
      const x = sign * 4.79
      const pier = h.group(frame, [x, 0, 0])
      h.part(pier, 'barrel', basalt, [0, 3.2, 0], [0.48, 6.4, 0.48])
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8,
          dx = 0.492 * Math.cos(a),
          dz = 0.492 * Math.sin(a)
        h.part(pier, 'pipe', i % 2 ? slate : basalt, [dx, 3.1, dz], [0.117, 6.2, 0.117])
      }
      for (const [y, r, w, m] of [
        [0.14, 0.79, 0.28, basalt],
        [0.32, 0.72, 0.08, gold],
        [0.54, 0.655, 0.28, slate],
        [0.76, 0.645, 0.092, gold],
        [5.69, 0.656, 0.18, basalt],
        [5.85, 0.69, 0.06, gold],
        [6, 0.739, 0.22, slate],
        [6.178, 0.76, 0.07, gold],
        [6.319, 0.827, 0.19, basalt],
      ] as const)
        h.part(pier, 'pipe', m, [0, y, 0], [r, w, r])
      for (const offset of [-0.18, 0.18])
        h.part(pier, 'pipe', gold, [-sign * 0.56, 3.27, offset], [0.021, 4.93, 0.021])
      rib(frame, x, 0, 11.73, 0.31, basalt)
      rib(frame, x - sign * 0.32, 0, 11.36, 0.041, gold)
      rib(frame, x - sign * 0.428, 0, 11.23, 0.024, sideGlow)
      for (const dz of [-0.35, 0.35]) rib(frame, x, dz, 11.77, 0.094, slate)
      if (bay < 7) {
        const cross = h.group(frame, [0, 0, -2.1])
        rib(cross, x, 2.1, 11.75, 0.118, slate)
        rib(cross, x, -2.1, 11.75, 0.118, slate)
        // Recessed bays with tracery and narrow lancet windows.
        const wall = h.group(frame, [x + sign * 0.42, 0, -2.1])
        wall.rotation.y = (sign * pi) / 2
        h.part(wall, 'box', basalt, [0, 6.1, 0.49], [4.2, 12.2, 0.25])
        for (let i = -1; i <= 1; i++) {
          const height = i === 0 ? 6.18 : 5.56
          h.part(wall, 'box', sideGlow, [i * 0.73, height * 0.5 + 1.04, 0], [0.48, height, 0.08])
          h.part(wall, 'box', moon, [i * 0.73, height * 0.5 + 1.04, -0.07], [0.056, height, 0.05])
          for (const side of [-1, 1]) {
            h.rod(
              wall,
              [i * 0.73 + 0.264 * side, 1, 0],
              [i * 0.73 + 0.264 * side, height + 1, 0],
              0.082,
              gold,
            )
            h.rod(wall, [i * 0.73 + 0.264 * side, height + 1, 0], [i * 0.73, height + 1.8, 0], 0.082, gold)
          }
        }
        h.part(wall, 'rim', moon, [0, 8.27, 0], [0.5, 0.5, 0.5])
        for (const shift of [-1, 1]) {
          const c = h.group(frame, [sign * 3.54, 0, shift * 1.04], true)
          h.part(c, 'pipe', gold, [0, 0.52, 0], [0.031, 1.04, 0.031])
          h.part(c, 'bead', gold, [0, 0.97, 0], [0.121, 0.113, 0.121])
          h.part(c, 'bead', glow, [0, 1.148, 0], [0.049, 0.139, 0.049])
          const light = h.spark(c, [0, 1.156, 0.071], 1.68, 0xffb453, 0.65)
          candles.push(light)
        }
      }
    }
    const boss = h.group(frame, [0, 11.32, 0])
    h.part(boss, 'sphere', gold, [0, 0, 0], [0.22, 0.348, 0.22])
    h.rod(boss, [0, 0, 0], [0, 0, -4.2], 0.114, gold)
  }
  for (let i = 0; i < 5; i++) {
    h.part(structure, 'box', basalt, [0, 0.11 + i * 0.167, -21.43], [8.37 - i * 0.41, 0.185, 3.25 - i * 0.55])
    h.part(structure, 'box', gold, [0, 0.182 + i * 0.167, -21.41], [8.42 - i * 0.41, 0.024, 3.25 - i * 0.55])
  }
  h.part(structure, 'box', basalt, [0, 6, -23.01], [19, 14, 0.52])
  h.part(structure, 'box', basalt, [0, 12.35, -9], [16, 1, 40])
  for (const side of [-1, 1]) {
    for (const dx of [1.21, 1.37, 2.88, 3.13, 3.75])
      h.part(structure, 'box', dx === 1.37 ? moon : gold, [dx * side, 0.009, -8], [0.019, 0.016, 30])
  }
  // Suspended harmonic forms. Each of the twelve chroma bins drives a
  // distinct focus, surrounded by orbiting wire ellipses and a light core.
  const singers = Array.from({ length: 12 }, (_, i) => {
    const side = i % 2 ? 1 : -1
    const row = Math.floor(i / 2),
      z = -3.6 - row * 2.85
    const mist = [glow, moon, aurora, [0xff8aab, 0.3, 2] as Finish][Math.floor(i / 3)]
    const cradle = h.group(h.root, [side * 2.36, 2.82, z], true)
    const holder = h.group(cradle)
    const color = mist[0]
    const crown = h.part(holder, 'fine', gold, [0, 0.734, 0], [0.36, 0.36, 0.36], [pi / 2, 0, 0])
    h.part(holder, 'fine', mist, [0, 0.734, 0], [0.308, 0.308, 0.308], [pi / 2, 0, 0])
    for (let j = 0; j < 6; j++) {
      h.part(holder, 'rim', j % 2 ? gold : mist, [0, 0, 0], [0.26, 0.92, 0.36], [0.06, (j * pi) / 6, 0.061])
    }
    for (const y of [-0.92, 0.92]) {
      h.part(holder, 'bead', gold, [0, y, 0], [0.043, 0.139, 0.043])
      h.part(holder, 'pipe', mist, [0, y * 1.335, 0], [0.009, 0.51, 0.009])
    }
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8
      h.part(
        holder,
        'bead',
        mist,
        [0.254 * Math.cos(a), 0.061 * Math.sin(3 * a), 0.254 * Math.sin(a)],
        [0.028, 0.078, 0.028],
      )
    }
    const star = h.part(holder, 'bead', mist, [0, 0, 0], [0.065, 0.205, 0.065])
    const haze = h.spark(cradle, [0, 0, 0.125], 2.99, color, 0.63)
    const shaft = h.spark(cradle, [0, 0, 0.13], 0.079, color, 0.46, 15)
    return { cradle, star, holder, crown, haze, shaft, z, side, row }
  })
  const dust = Array.from({ length: 435 }, () => {
    const p = new V((rand() - 0.5) * 8.6, rand() * 10, -rand() * 23)
    const node = h.group(h.root, p.toArray(), true)
    const r = 0.005 + rand() * 0.011
    h.part(node, 'box', rand() > 0.48 ? glow : moon, [0, 0, 0], [r, r, r])
    return { node, p, phase: rand() * tau }
  })
  h.finish()
  function update(f: Frame) {
    const activity = choirActivity(f)
    rose(f, activity)
    const density = Math.min(1, activity.count / 6)
    const harmony = f.opts?.harmony ?? 1
    const t = f.local * (0.12 + 0.88 * f.motion),
      notes = f.chroma
    const pitch = Math.log2(1 + activity.contour / 110)
    const parting = smooth((f.progress - 0.917) / 0.083) * f.motion

    for (let i = 0; i < singers.length; i++) {
      const { cradle, star, holder, haze, shaft, side, row, crown } = singers[i]
      const register = Math.floor(i / 3)
      const visible = activity.selected < 0 || activity.selected === register
      const amp = activity.levels[i] * (0.43 + 0.94 * f.rms) * harmony
      cradle.scale.setScalar(visible ? 1 : 0.14)
      cradle.position.z = singers[i].z + amp * 0.65
      crown.scale.setScalar(0.28 + 0.1 * density + 0.07 * amp)
      holder.rotation.y = t * (0.16 + row * 0.03) * side
      holder.rotation.z = 0.12 * Math.sin(t + i)
      holder.scale.y = 0.86 + 0.23 * amp + 0.044 * pitch
      crown.rotation.x = pi * 0.5 + 0.18 * Math.sin(i + t)
      star.emission = 0.48 + amp * 4.5
      star.scale.y = 0.116 + amp * 0.275
      haze.emission = 0.15 + amp * 1.3
      shaft.emission = 0.10 + amp * 0.52
      cradle.position.x =
        side * (1.70 + 0.52 * f.width + 0.17 * Math.sin(t * 0.49 + row) + 0.2 * row - 0.24 * amp)
      cradle.position.y =
        1.82 +
        0.7 * register +
        0.13 * Math.sin(0.74 * t + row * 1.35) +
        0.1 * pitch +
        0.41 * amp +
        parting * 3
    }
    for (let i = 0; i < candles.length; i++)
      candles[i].emission = 0.64 + 0.24 * (notes[i % 12] || 0) + 0.07 * Math.sin(t * 8 + i)
    for (const { node, p, phase } of dust) {
      node.position.set(p.x + 0.28 * Math.sin(phase + t * 0.72), p.y + 0.42 * Math.cos(phase + t * 0.54), p.z)
      node.scale.setScalar(0.69 + 0.31 * Math.sin(phase + t) + parting * 3)
    }
    h.uniforms.fracture.value = parting
    h.uniforms.light.value = 0.87 + 0.1 * f.rms + 0.12 * density
    h.uniforms.chord.value.set(activity.color)
    const x = f.x * 2.87 + 0.63 * Math.sin(t * 0.16) * f.motion * Math.min(1, f.aspect)
    const y = Math.max(0.59, 2.07 + 0.31 * Math.sin(t * 0.27) * f.motion + f.y * 1.79)
    const travel = f.follow
      ? 0.855
      : (0.5 - 0.5 * Math.cos(f.progress * pi * 1.69)) * f.motion * (0.56 + 0.36 * smooth(f.aspect - 0.55))
    const z = Math.max(-15.5, 6.42 - 17 * travel - 5 * (f.zoom - 1))
    h.camera.position.set(x, y, z)
    h.camera.fov = 51 + Math.max(0, 1.26 - f.aspect) * 28
    h.camera.lookAt(-0.33 * x, 3.92 - 0.43 * f.y, -22)
    if (f.target === 'rose') {
      h.camera.position.set(x, 5.7 + 1.9 * f.y, -22 + Math.min(22, 10 / (f.zoom * Math.min(1, f.aspect))))
      h.camera.lookAt(0, 6, -22.5)
    }
    Object.assign(h.metrics, {
      voices: singers.length,
      pitch: activity.contour,
      activeVoices: activity.count,
      register: activity.selected,
      harmonicDensity: density,
      arches: 8,
      naveDepth: 30,
      travel: 6.42 - z,
    })
    h.render(f)
  }
  const anchor=(midi:number,register:number)=>singers[register*3+midi%3]?.cradle.position.clone()
  return { anchor,scene: h.scene, camera: h.camera, update, metrics: h.metrics, dispose: () => h.dispose() }
}
