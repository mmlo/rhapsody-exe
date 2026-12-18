import {
  Scene,
  PerspectiveCamera,
  BufferGeometry,
  Material,
  Texture,
  MeshStandardMaterial,
  InstancedMesh,
} from 'three'
import type { Frame, NoteEvent } from '../types'
import { createModels } from './models.js'
import { prepare, upper, names, clamp, sounding } from './score'

const empty: NoteEvent[] = []
export function createStudio() {
  const scene = new Scene(),
    camera = new PerspectiveCamera(33, 1, 0.035, 550)
  const metrics: Record<string, number> = {}
  let notes: NoteEvent[] | undefined
  let wireState = ''
  let plan: ReturnType<typeof prepare>
  let build: ReturnType<typeof createModels>
  const cache = new Map<number, ReturnType<typeof build>>()
  function dispose() {
    const resources = new Set<BufferGeometry | Texture | Material | InstancedMesh>()
    scene.traverse((obj) => {
      if ('geometry' in obj && obj.geometry instanceof BufferGeometry) resources.add(obj.geometry)
      if ('material' in obj && obj.material instanceof Material) {
        resources.add(obj.material)
        for (const value of Object.values(obj.material)) if (value instanceof Texture) resources.add(value)
      }
      if (obj instanceof InstancedMesh) resources.add(obj)
    })
    if (scene.environment) resources.add(scene.environment)
    if (scene.background instanceof Texture) resources.add(scene.background)
    resources.forEach((x) => x.dispose())
    scene.clear()
    scene.environment = null
    scene.background = null
    cache.clear()
    notes = undefined
    wireState = ''
  }
  function update(f: Frame, focus: string) {
    if (notes !== (f.score.notes ?? empty)) {
      dispose()
      notes = f.score.notes ?? empty
      plan = prepare(notes)
      build = createModels(scene, plan.tracks, f.quality)
    }
    const { tracks, shots } = plan
    const [key, angle] = focus.split('@'),
      [name, drum] = key.split(':')
    const auto = shots[Math.max(0, upper(shots, f.t) - 1)]
    const id = name === 'auto' ? auto.id : names.findIndex((x) => x === name)
    const piece = id === 4 && [36, 38, 42, 47, 49, 55].includes(+drum) ? +drum : 0
    const preset = name === 'auto' && f.motion ? auto.preset : Number(angle) || 0
    const nextWireState = [id, piece, f.follow].join()
    for (const rig of cache.values()) rig.root.visible = false
    let yaw = 0.04,
      elev = 0.035,
      x = 0,
      y = 0,
      z = 0,
      width = 48,
      height = 25
    for (let i = 0; i < tracks.length; i++) {
      if (i !== id && id !== -1) continue
      const lookup = piece || i
      if (!cache.has(lookup)) cache.set(lookup, build(i, piece))
      const rig = cache.get(lookup)!,
        g = rig.root
      g.visible = true
      g.position.set(0, 0, 0)
      g.rotation.set(0, 0, 0)
      g.scale.setScalar(1)
      rig.animate(f)
      if (id === -1) {
        const portrait = f.aspect < 1.15
        const cols = portrait ? 2 : 3
        width = cols * 16
        height = (6 / cols) * 10 + 2
        g.position.set(
          ((i % cols) - (cols - 1) / 2) * 15,
          ((6 / cols - 1) / 2 - Math.floor(i / cols)) * 10,
          0,
        )
        g.rotation.x = i === 1 ? 0.9 : 0
        g.scale.setScalar(15 / rig.span)
      } else {
        const shot = rig.shots[preset] ?? rig.shots[0]
        ;[, yaw, elev, , x, y, z] = shot
        width = rig.span / shot[3]
        height = rig.height / shot[3]
      }
      if (nextWireState !== wireState) {
        g.traverse((o) => {
          if ('material' in o && o.material instanceof MeshStandardMaterial) o.material.wireframe = f.follow
        })
      }
    }
    wireState = nextWireState
    const az = yaw + f.x * Math.PI + Math.sin(f.t * 0.31) * 0.075 * f.motion
    const el = clamp(elev + f.y * 1.51, -1.53, 1.53)
    const d = Math.max(height, width / f.aspect) / (2 * Math.tan((camera.fov * Math.PI) / 360) * f.zoom)
    camera.aspect = f.aspect
    camera.far = Math.max(550, d * 2)
    camera.position.set(
      x + Math.sin(az) * Math.cos(el) * d,
      y + Math.sin(el) * d,
      z + Math.cos(az) * Math.cos(el) * d,
    )
    camera.lookAt(x, y, z)
    camera.updateProjectionMatrix()
    Object.assign(metrics, {
      studioFocus: id,
      studioAngle: preset,
      studioPiece: piece,
      studioEvents: notes.length,
    })
    for (const m of tracks)
      metrics[m.key] = sounding(m, f.t).filter(
        (e) => m.key !== 'vocals' || (f.register ?? -1) < 0 || f.register === e.line,
      ).length
  }
  return { scene, camera, update, metrics, dispose }
}
