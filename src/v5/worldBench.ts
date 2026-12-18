import * as T from 'three'
import { Hall, pi, tau, copper, gold, silver, iron, glow, V, clamp } from '../scenes/hallLight.ts'
import type { Finish, XYZ } from '../scenes/hallLight.ts'
import type { Frame } from '../types'
import type { Strike, WorldData } from './types'

export const colors = [0xffeed7, 0xffc276, 0xff5940, 0xa88aff, 0x4adfff, 0x5bffc0]
export const cyan: Finish = [0x52deff, 0.38, 1.2]
export const walnut: Finish = [0x772a0e, -0.95, 0]
export const dark: Finish = [0x100e15, 0.32, 0]
export const scarlet: Finish = [0xff3135, 0.3, 1.5]
export const glowColor = (id: number): Finish => [colors[id] || 0xffddb3, 0.34, 0.85]

export function slice(events: Strike[], t: number, before: number, after: number) {
  let lo = 0,
    hi = events.length
  while (lo < hi) {
    const middle = (lo + hi) >>> 1
    if (events[middle].time < t - before) lo = middle + 1
    else hi = middle
  }
  let end = lo
  while (end < events.length && events[end].time <= t + after) end++
  return events.slice(lo, end)
}

// Coordinates remain in the V4 material rig's key-light volume. Batches split
// moving mechanisms from fixed frame members. Each scene owns its GPU objects.
export class Bench extends Hall {
  private textures: T.Texture[] = []
  private extras: (T.Material | T.BufferGeometry)[] = []
  constructor() {
    super(false)
    this.uniforms.marble.value.set(100, 100, 100)
    this.uniforms.light.value = 1.4
    this.scene.background = new T.Color(0x050509)
  }
  keep<TResource extends T.Material | T.BufferGeometry>(resource: TResource) {
    this.extras.push(resource)
    return resource
  }
  desk(tint: number, glowColor: number) {
    // Dark enamel with local soft contact shadows below the cabinet and keyboard.
    const desk = new T.Mesh(
      new T.PlaneGeometry(24, 20),
      new T.ShaderMaterial({
        uniforms: { tint: { value: new T.Color(tint) }, accent: { value: new T.Color(glowColor) } },
        vertexShader: `varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `
       varying vec2 p; uniform vec3 tint,accent;
       void main(){
         vec2 q=p/vec2(7.,5.);
         float shadow=1.-smoothstep(.05,.65,length(max(abs(p)-vec2(3.7,1.6),0.)));
         float lens=exp(-2.*abs(p.x+1.1)-.9*abs(p.y+2.));
         float grain=fract(sin(dot(floor(p*143.),vec2(93.1,53.)))*43432.5);
         vec3 c=tint*exp(-dot(q,q))*(.54+.08*sin(104.*p.x+cos(p.y*1.55))+grain*.25)*(1.-shadow*.84);
         c+=accent*lens*.19;
         gl_FragColor=vec4(c,1.);
         #include <colorspace_fragment>
       }`,
      }),
    )
    desk.position.y = 0.105
    desk.rotation.x = -pi / 2
    this.scene.add(desk)
  }
  panel(width: number, height: number, pos: XYZ, scale: XYZ, tilt = 0) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    texture.generateMipmaps = false
    texture.minFilter = T.LinearFilter
    this.textures.push(texture)
    const mesh = new T.Mesh(
      new T.PlaneGeometry(scale[0], scale[1]),
      new T.MeshBasicMaterial({ map: texture }),
    )
    mesh.position.set(...pos)
    mesh.rotation.x = tilt
    this.scene.add(mesh)
    return { ctx: canvas.getContext('2d')!, texture, mesh }
  }
  override dispose() {
    this.textures.forEach((t) => t.dispose())
    this.extras.forEach((e) => e.dispose())
    super.dispose()
  }
  ring(
    parent: T.Object3D,
    pos: XYZ,
    r: number,
    coat: Finish = gold,
    style: 'rim' | 'fine' | 'band' = 'rim',
    axis: 'x' | 'z' | 'y' = 'z',
  ) {
    return this.part(
      parent,
      style,
      coat,
      pos,
      [r, r, r],
      axis === 'x' ? [0, pi / 2, 0] : axis === 'y' ? [pi / 2, 0, 0] : undefined,
    )
  }
  drum(parent: T.Object3D, pos: XYZ, r: number, length: number, coat: Finish, axis: 'x' | 'z' | 'y' = 'z') {
    return this.part(
      parent,
      'barrel',
      coat,
      pos,
      [r, length, r],
      axis === 'x' ? [0, 0, pi / 2] : axis === 'z' ? [pi / 2, 0, 0] : undefined,
    )
  }
  bolt(parent: T.Object3D, pos: XYZ, r = 0.05, axis: 'z' | 'y' = 'z') {
    this.drum(parent, pos, r, 0.027, silver, axis)
    this.part(
      parent,
      'box',
      dark,
      [pos[0], pos[1] + (axis === 'y' ? 0.014 : 0), pos[2] + (axis === 'z' ? 0.014 : 0)],
      [r * 1.55, 0.009, 0.009],
      axis === 'y' ? [0, 0.53, 0] : [0, 0, 0.55],
    )
  }
  gear(parent: T.Object3D, pos: XYZ, r: number, count: number, mat: Finish = gold) {
    const wheel = this.group(parent, pos, true)
    const metal = mat === gold ? copper : gold
    for (let k = 0; k < count; k++) {
      const a = (tau * k) / count
      this.part(
        wheel,
        'box',
        mat,
        [r * Math.cos(a), r * Math.sin(a), 0],
        [Math.min(0.085, r * 0.19), (r * 2.85) / count, 0.078],
        [0, 0, a],
      )
    }
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6,
        c = Math.cos(a),
        s = Math.sin(a)
      this.part(wheel, 'bevel', mat, [0.54 * r * c, 0.54 * r * s, 0], [r * 0.78, r * 0.115, 0.073], [0, 0, a])
      this.part(
        wheel,
        'box',
        iron,
        [0.54 * r * c, 0.54 * r * s, 0.037],
        [r * 0.46, r * 0.048, 0.006],
        [0, 0, a],
      )
      this.part(wheel, 'bead', silver, [0.855 * r * c, 0.855 * r * s, 0.061], [0.026, 0.026, 0.021])
    }
    this.ring(wheel, [0, 0, 0], r * 0.919, mat, 'band')
    this.ring(wheel, [0, 0, 0.033], r * 0.846, metal)
    this.ring(wheel, [0, 0, 0.045], r * 0.96, mat)
    this.ring(wheel, [0, 0, 0], r * 0.324, mat, 'band')
    this.drum(wheel, [0, 0, 0], r * 0.22, 0.28, metal)
    this.drum(wheel, [0, 0, 0.15], r * 0.154, 0.052, iron)
    this.ring(wheel, [0, 0, 0.174], r * 0.147, glow)
    this.bolt(wheel, [0, 0, 0.17], r * 0.09)
    return wheel
  }
  cameraRig(f: Frame, target: T.Vector3, distance: number, yaw: number, elevation: number, fov = 39) {
    const ratio = f.aspect
    const dist = (distance * Math.max(1, Math.min(4, 1.31 / ratio))) / Math.max(0.52, f.zoom)
    const az = yaw + f.x * 1.25,
      el = Math.min(1.44, Math.max(-0.12, elevation + f.y * 0.85))
    this.camera.position
      .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
      .multiplyScalar(dist)
      .add(target)
    this.camera.fov = fov
    this.camera.lookAt(target)
    this.camera.setViewOffset(1000, 1000, 0, 54, 1000, 1000)
    this.render(f)
  }
}

export type Runner = (f: Frame, data: WorldData) => void
export function mount(bench: Bench, run: Runner) {
  bench.finish()
  return { scene: bench.scene, camera: bench.camera, update: run, dispose: () => bench.dispose() }
}

export function lightPulse(age: number, strength: number) {
  return age < 0 ? 0 : Math.exp(-Math.max(0, age) * 6) * clamp(strength)
}
export { V }
