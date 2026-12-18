import * as T from 'three'

// The star positions only exist in the vertex shader. Reuse its exact transform,
// and rasterize a small window centred on the pointer only on explicit selection.
export function particleProbe(
  stars: T.Points<T.BufferGeometry, T.ShaderMaterial>,
  scene: T.Scene,
  vertexShader: string,
) {
  const { uniforms } = stars.material
  const side = 31,
    half = 15
  const ids = new T.ShaderMaterial({
    uniforms,
    vertexShader: '#define ID_PASS\n' + vertexShader,
    fragmentShader: `
 varying vec3 identifier;
 void main(){
   if(length(gl_PointCoord-.5)>.39)discard;
   gl_FragColor=vec4(identifier,1.);
 }`,
  })
  const probe = new T.Points(stars.geometry, ids)
  probe.frustumCulled = false
  const target = new T.WebGLRenderTarget(side, side)
  const pixels = new Uint8Array(side * side * 4)
  const history = new T.BufferGeometry()
  const count = 49
  for (const key of ['position', 'variations'])
    history.setAttribute(key, new T.BufferAttribute(new Float32Array(3 * count), 3))
  const trail = new T.Line(
    history,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: '#define TRAIL_PASS\n' + vertexShader,
      fragmentShader: 'varying float age; void main(){gl_FragColor=vec4(1.,.85,.52,.9*(1.-age));}',
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  )
  trail.visible = false
  trail.frustumCulled = false
  trail.renderOrder = 10
  scene.add(trail)
  function select(id: number) {
    uniforms.chosen.value = id
    trail.visible = id >= 0 && stars.visible
    if (id < 0) return
    for (const key of ['position', 'variations']) {
      const source = stars.geometry.getAttribute(key),
        attr = history.getAttribute(key)
      for (let j = 0; j < count; j++) attr.setXYZ(j, source.getX(id), source.getY(id), source.getZ(id))
      attr.needsUpdate = true
    }
  }
  return {
    select,
    pick(r: T.WebGLRenderer, camera: T.Camera, x: number, y: number) {
      const prev = r.getRenderTarget()
      const { width, height } = r.domElement
      target.viewport.set(half - Math.floor(x * width), half - Math.floor((1 - y) * height), width, height)
      try {
        r.setRenderTarget(target)
        r.render(probe, camera)
        r.readRenderTargetPixels(target, 0, 0, side, side, pixels)
      } finally {
        r.setRenderTarget(prev)
      }
      let best = Infinity,
        id = -1
      for (let j = 0; j < side * side; j++) {
        const distance = ((j % side) - half) ** 2 + (Math.floor(j / side) - half) ** 2
        if (distance >= best || pixels[j * 4 + 3] === 0) continue
        const code = pixels[j * 4] + 256 * pixels[j * 4 + 1] + 65536 * pixels[j * 4 + 2]
        if (code > 0 && code <= stars.geometry.drawRange.count) {
          id = code - 1
          best = distance
        }
      }
      return id
    },
    dispose() {
      history.dispose()
      trail.material.dispose()
      target.dispose()
      ids.dispose()
    },
  }
}
