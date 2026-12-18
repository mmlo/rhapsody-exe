import { Color, DynamicDrawUsage, InstancedMesh, Matrix4 } from 'three'

// Keep the kinematic hierarchy for animation. Repeated hardware (including
// moving parts) shares one draw per geometry and finish in the rendered scene.
export function batchHardware(root) {
  const buckets = new Map()
  root.traverse((obj) => {
    if (!obj.isMesh || obj.userData.individual || obj.children.length) return
    const key = obj.geometry.id + ':' + (obj.userData.finish ?? obj.material.id)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(obj)
  })
  const batches = []
  for (const objects of buckets.values()) {
    if (objects.length < 2) continue
    const first = objects[0],
      tinted = !!first.userData.finish
    const material = tinted ? first.material.clone() : first.material
    if (tinted) {
      material.color.set(0xffffff)
      material.emissive.set(0)
    }
    const batch = new InstancedMesh(first.geometry, material, objects.length)
    batch.instanceMatrix.setUsage(DynamicDrawUsage)
    batch.frustumCulled = false
    root.add(batch)
    for (const obj of objects) obj.visible = false
    batches.push({ objects, batch, tinted })
  }
  const inverse = new Matrix4(),
    local = new Matrix4(),
    color = new Color(),
    glow = new Color()
  return () => {
    root.updateMatrixWorld(true)
    inverse.copy(root.matrixWorld).invert()
    for (const { objects, batch, tinted } of batches) {
      let count = 0
      instances: for (const obj of objects) {
        for (let node = obj.parent; node !== root; node = node.parent) {
          if (!node.visible) continue instances
        }
        batch.setMatrixAt(count, local.multiplyMatrices(inverse, obj.matrixWorld))
        if (tinted) {
          const mat = obj.material
          color.copy(mat.color).add(glow.copy(mat.emissive).multiplyScalar(mat.emissiveIntensity * 1.5))
          batch.setColorAt(count, color)
        }
        count++
      }
      batch.count = count
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
  }
}
