// A small instanced material library. The light rigs are analytic, so that
// moving the camera changes the reflection without a cube map or shadow pass.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Frame } from '../types'

export const pi = Math.PI,
  tau = 2 * pi,
  V = T.Vector3
export type XYZ = [number, number, number]
export type Finish = [number, number, number] // sRGB, reflectivity, incandescence
export const gold: Finish = [0xd49a50, 0.93, 0],
  silver: Finish = [0xb7bac4, 1, 0],
  copper: Finish = [0xa2532b, 0.9, 0],
  iron: Finish = [0x322932, 0.78, 0],
  lacquer: Finish = [0x400e08, -1, 0],
  ceramic: Finish = [0xffe5bb, 0.19, 0],
  glow: Finish = [0xffbd62, 0.42, 2.5],
  basalt: Finish = [0x2b3051, 0.26, 0],
  slate: Finish = [0x565579, 0.28, 0],
  moon: Finish = [0xc1e6ff, 0.3, 2],
  aurora: Finish = [0x695aff, 0.3, 2]
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const smooth = (x: number) => {
  const y = clamp(x)
  return y * y * (3 - 2 * y)
}
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const vertexShader = `
attribute vec3 finish;
varying vec3 n,p,local,dye;
varying vec2 coat;
varying float scatter;
uniform float fracture, mirror;
void main(){
 mat3 a=mat3(instanceMatrix);
 n=normalize(a*(normal/max(vec3(1.e-12),vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2])))));
 local=position;
 p=(instanceMatrix*vec4(position,1.)).xyz;
 float seed=finish.z;
 scatter=smoothstep(0.,1.,fracture*1.35-.35*seed);
 vec3 center=instanceMatrix[3].xyz;
 p=mix(p,center,scatter*.999);
 p+=scatter*(center*.38+vec3(cos(78.*seed)*1.5,seed*3.,sin(38.*seed)*1.));
 p.y*=mirror;
 n.y*=mirror;
 coat=finish.xy; dye=instanceColor;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fragmentShader = `
varying vec3 n,p,local,dye;
varying vec2 coat;
varying float scatter;
uniform float church,mirror,light;
uniform float chord[12];
uniform vec3 marble;
float hash(vec2 q){vec3 p3=fract(q.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
void main(){
 vec3 N=normalize(n),V=normalize(cameraPosition-p);
 if(dot(N,V)<0.) N=-N;
 vec3 R=reflect(-V,N);
 float m=abs(coat.x), rim=pow(1.-abs(dot(N,V)),3.);
 vec3 base=dye;
 float grain=hash(gl_FragCoord.xy);
 if(church<.5 && coat.x>.75){
   float rings=length(local.xy)*155.+local.z*6.;
   float brush=sin(rings)*exp(-abs(fwidth(rings)));
   base*=.96+.04*brush;
   R.y+=.012*brush;
 }
 if(coat.x<0.){base*=.8+.22*sin(local.y*430.+3.*sin(local.x*25.+local.z*14.));m=.17;}
 vec3 warm=vec3(1.,.64,.30), cool=vec3(.42,.68,1.);
 vec3 L=normalize(mix(vec3(-4.,7.,3.),vec3(0.,7.,-24.),church)-p);
 vec3 L2=normalize(mix(vec3(5.,3.,.6),vec3(-4.,3.,-3.),church)-p);
 vec3 L3=normalize(vec3(.2,.64,.58));
 float a=max(0.,dot(L,N)), b=max(0.,dot(L2,N)), c=max(0.,dot(L3,N));
 vec3 diffuse=(.08+vec3(1.,.78,.50)*a*1.25+cool*b*.85+c*.26)*base;
 float angle=R.y+.025*R.x;
 float panel=smoothstep(.37,.43,angle)*(1.-smoothstep(.59,.76,angle));
 float horizon=exp(-abs(angle+.22)*36.)+exp(-abs(angle-.91)*65.);
 float flags=smoothstep(.74,.81,abs(R.x))*(1.-smoothstep(.93,.99,abs(R.x)));
 vec3 station=warm*panel*1.4+vec3(1.,.9,.78)*horizon*1.1+cool*flags*.85;
 vec3 spots=warm*pow(max(0.,dot(R,L)),55.)*9.+cool*pow(max(0.,dot(R,L2)),32.)*5.;
 float f=.026+rim*.42;
 spots*=.5; station*=.76;
 vec3 color=diffuse*(1.-m*.63)+(station+spots)*mix(vec3(f),base,m*m)*(.87+.23*grain);
 color+=base*(coat.y+rim*m*.28);
 if(church<.5){
   // Backstage falls into shadow behind a pool of warm key light.
   float backdrop=smoothstep(-4.,-.75,p.z);
   float aperture=1.-smoothstep(1.75,7.5,length((p-vec3(0.,2.,.65))*vec3(1.,1.5,.5)));
   float deck=smoothstep(.24,.57,p.y);
   color*=.08+.92*aperture;
   float underKey=(1.-smoothstep(.15,.24,abs(fract(p.x*2.+.5)-.5)*.5))*
     (1.-smoothstep(.46,.75,abs(p.z-1.15)))*(1.-smoothstep(.377,.43,p.y));
   color*=1.-.49*underKey;
   color+=m*m*m*vec3(.33,.36,.42)*pow(max(dot(R,normalize(vec3(.37,.2,.88))),0.),145.);
   float d=distance(p,marble);
   color+=vec3(.04,.47,.72)*exp(-d*4.1)*smoothstep(.17,.3,d);
   if(d<.165 && coat.x>.9) {
     // Cyan inlay catches a rim light, with a dark band between the softbox reflections.
     color+=vec3(.014,.21,.31)*(.34+2.5*rim);
     color+=vec3(.74,1.,1.4)*smoothstep(.86,.99,dot(R,normalize(vec3(-.66,.37,.48))));
   }
   color*=.04+.96*backdrop;
   color*=.29+.71*deck;
   color*=1.-.71*exp(-length(vec2(p.x-marble.x,p.z-marble.z))*4.)*step(p.y,.57);
   color+=pow(max(0.,dot(R,normalize(vec3(-.45,.4,-.6)))),20.)*vec3(.12,.21,.44);
   color+=mix(vec3(.001,.002,.008),vec3(.03,.014,.004),backdrop)*aperture;
   color+=base*warm*exp(-length(p-vec3(0.,3.,-2.))*.75)*.9;
 }else{
   float aperture=1.-smoothstep(1.,6.8,abs(p.x));
   float beam=(1.-smoothstep(-22.,4.,p.z));
   color*=.065+.37*aperture+.36*beam;
   color+=cool*(rim*.038+base*.096);
   float dz=abs(fract((p.z-7.5)/4.2+.5)-.5);
   float candle=length(vec3(abs(p.x)-3.54,abs(p.y)-1.15,dz*4.2-1.04));
   color+=warm*exp(-candle*2.)*.69;
   float sector=mod(floor((7.5-p.z)/4.2+.5)*2.+step(0.,p.x),12.);
   float response=chord[int(sector)];
   color+=response*(.04+.28*rim)*mix(vec3(.31,.24,1.),warm,step(0.,p.x))*smoothstep(2.,6.,abs(p.y));
   color*=.5+.5*(1.-smoothstep(9.,12.,abs(p.y)));
   color*=.23+.77*smoothstep(0.,1.2,abs(p.y));
 }
 float dist=distance(cameraPosition,p);
 float fog=1.-exp(-pow(dist*mix(.031,.027,church),2.));
 vec3 haze=mix(vec3(.006,.003,.005),vec3(.054,.044,.171),church);
 color=mix(color,haze,fog*mix(.66,.95,church)/(1.+coat.y));
 color+=scatter*scatter*vec3(.78,.49,.21);
 if(mirror<0.){
   vec3 floorHit=mix(cameraPosition,p,cameraPosition.y/(cameraPosition.y-p.y));
   vec2 tile=abs(fract(floorHit.xz*vec2(.7,.5)+vec2(.5,0.))-.5);
   float line=smoothstep(.49,.5,max(tile.x,tile.y));
   color=color*(.24+.18*grain)*(1.-.85*line)+vec3(.006,.009,.03);
 }
 vec3 exposure=color*light;
 float white=max(max(exposure.r,exposure.g),exposure.b);
 color=exposure*(1.+.35*white)/(1.+white);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`
const flareVS = `
uniform float fracture;
attribute vec3 finish;
varying vec3 tint;
varying vec2 st;
void main(){
 vec4 origin=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 origin.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
 st=uv*2.-1.; tint=instanceColor*finish.y*(1.-smoothstep(0.,.39,fracture));
 gl_Position=projectionMatrix*origin;
}`
const flareFS = `
varying vec3 tint;
varying vec2 st;
void main(){
 float r=length(st);
 float alpha=pow(max(0.,1.-r),3.)+.29*exp(-r*18.);
 gl_FragColor=vec4(tint,alpha*.52);
 #include <colorspace_fragment>
}`
type Node = T.Object3D & { emission?: number }
interface Item {
  node: Node
  material: Finish
}
interface Batch {
  items: Item[]
  mesh: T.InstancedMesh
  finish: T.InstancedBufferAttribute
  reflection?: T.InstancedMesh
  dynamic: boolean
}

export class Hall {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(44, 1, 0.05, 120)
  readonly root = new T.Object3D()
  readonly metrics: Record<string, number> = {}
  readonly uniforms = {
    marble: { value: new V() },
    chord: { value: new Float32Array(12) },
    fracture: { value: 0 },
    mirror: { value: 1 },
    church: { value: 0 },
    light: { value: 1 },
  }
  readonly groups = new Map<T.BufferGeometry, Item[]>()
  readonly moving = new Set<T.Object3D>()
  readonly batches: Batch[] = []
  private cloud?: T.Points
  readonly paths = new Map<string, T.BufferGeometry>()
  readonly geometry = {
    box: new T.BoxGeometry(),
    bevel: new RoundedBoxGeometry(1, 1, 1, 1, 0.075),
    barrel: new T.CylinderGeometry(1, 1, 1, 32),
    pipe: new T.CylinderGeometry(1, 1, 1, 10),
    bead: new T.SphereGeometry(1, 10, 8),
    sphere: new T.SphereGeometry(1, 32, 20),
    rim: new T.TorusGeometry(1, 0.023, 5, 52),
    fine: new T.TorusGeometry(1, 0.009, 4, 60),
    band: new T.TorusGeometry(1, 0.074, 8, 64),
    flare: new T.PlaneGeometry(),
  }
  readonly mat = new T.ShaderMaterial({
    uniforms: this.uniforms,
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
  })
  readonly reflected = new T.ShaderMaterial({
    uniforms: { ...this.uniforms, mirror: { value: -1 } },
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
  })
  readonly shine = new T.ShaderMaterial({
    uniforms: this.uniforms,
    vertexShader: flareVS,
    fragmentShader: flareFS,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  readonly church: boolean
  constructor(church: boolean) {
    this.church = church
    this.uniforms.church.value = +church
    this.scene.background = new T.Color(church ? 0x090921 : 0x090507)
  }
  group(parent = this.root, pos: XYZ = [0, 0, 0], moving = false) {
    const o = new T.Object3D()
    o.position.set(...pos)
    parent.add(o)
    if (moving) this.moving.add(o)
    return o
  }
  part(
    parent: T.Object3D,
    shape: keyof Hall['geometry'] | T.BufferGeometry,
    material: Finish,
    pos: XYZ,
    scale: XYZ,
    rot?: XYZ,
  ): Node {
    const geometry = typeof shape === 'string' ? this.geometry[shape] : shape
    let items = this.groups.get(geometry)
    if (!items) this.groups.set(geometry, (items = []))
    const node = this.group(parent, pos)
    node.scale.set(...scale)
    if (rot) node.rotation.set(...rot)
    items.push({ node, material })
    return node
  }
  spark(parent: T.Object3D, pos: XYZ, size: number, color = 0xff9b45, power = 0.6, stretch = 1) {
    return this.part(parent, 'flare', [color, 0, power], pos, [size * stretch, size, 1])
  }
  rod(parent: T.Object3D, a: XYZ, b: XYZ, r: number, m: Finish, shape: 'pipe' | 'barrel' | 'box' = 'pipe') {
    const axis = new V(...b).sub(new V(...a)),
      mid = new V(...a).addScaledVector(axis, 0.5)
    const rod = this.part(parent, shape, m, mid.toArray(), [r, axis.length(), r])
    rod.quaternion.setFromUnitVectors(new V(0, 1, 0), axis.normalize())
    return rod
  }
  tube(parent: T.Object3D, key: string, path: XYZ[], r: number, m: Finish, segments = 32) {
    let g = this.paths.get(key)
    if (!g) {
      g = new T.TubeGeometry(new T.CatmullRomCurve3(path.map((p) => new V(...p))), segments, r, 7, false)
      this.paths.set(key, g)
    }
    return this.part(parent, g, m, [0, 0, 0], [1, 1, 1])
  }
  finish() {
    const seed = rng(4091)
    this.root.updateMatrixWorld(true)
    for (const [geo, items] of this.groups) {
      const flare = geo === this.geometry.flare
      const animated = items.filter(({ node }) => {
        let p: T.Object3D | null = node
        while (p) {
          if (this.moving.has(p)) return true
          p = p.parent
        }
        return false
      })
      const movers = new Set(animated)
      const fixed = items.filter((x) => !movers.has(x))
      for (const subset of [fixed, animated]) {
        if (!subset.length) continue
        const g = subset === fixed && animated.length ? geo.clone() : geo
        const finish = new T.InstancedBufferAttribute(new Float32Array(subset.length * 3), 3)
        g.setAttribute('finish', finish)
        const mesh = new T.InstancedMesh(g, flare ? this.shine : this.mat, subset.length)
        mesh.frustumCulled = false
        for (let i = 0; i < subset.length; i++) {
          const item = subset[i]
          mesh.setMatrixAt(i, item.node.matrixWorld)
          mesh.setColorAt(i, new T.Color(item.material[0]))
          finish.setXYZ(i, item.material[1], item.material[2], seed())
        }
        this.scene.add(mesh)
        const batch: Batch = { mesh, items: subset, finish, dynamic: subset === animated }
        if (this.church && !flare) {
          const mirror = new T.InstancedMesh(g, this.reflected, subset.length)
          mirror.instanceColor = mesh.instanceColor
          mirror.instanceMatrix = mesh.instanceMatrix
          mirror.frustumCulled = false
          this.scene.add(mirror)
          batch.reflection = mirror
        }
        this.batches.push(batch)
      }
    }
    this.cloud = this.fractureCloud()
    this.metrics.parts = Array.from(this.groups.values()).reduce((a, b) => a + b.length, 0)
  }
  // Sample actual surface vertices at construction time. The shower of
  // fragments keeps the hall silhouette before becoming a rotating cloud.
  private fractureCloud() {
    const random = rng(8017),
      coords: number[] = [],
      v = new V()
    for (const b of this.batches) {
      if (b.mesh.material === this.shine) continue
      const vertices = b.mesh.geometry.getAttribute('position')
      for (const item of b.items) {
        for (let i = 0; i < 14; i++) {
          v.fromBufferAttribute(vertices, Math.floor(random() * vertices.count)).applyMatrix4(
            item.node.matrixWorld,
          )
          coords.push(v.x, v.y, v.z)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    const m = new T.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
   uniform float fracture,church;
   varying vec3 color;
   void main(){
    float k=fract(sin(float(gl_VertexID)*.14147)*1877.56);
    vec3 p=position;
    p-=vec3(0.,mix(2.07,4.1,church),mix(0.,-10.,church));
    float a=(.5+k)*fracture*fracture*2.8;
    p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
    p+=vec3(sin(91.*k),cos(31.*k),cos(78.*k))*(.16+fracture*3.6);
    p*=1.-.57*fracture;
    p+=vec3(0.,mix(2.07,4.1,church),mix(0.,-10.,church));
    vec4 eye=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp((16.+25.*k)/(-eye.z),1.,6.);
    color=mix(vec3(1.,.59,.22),vec3(.47,.7,1.),smoothstep(.48,.89,fracture)*k);
   }`,
      fragmentShader: `
   uniform float fracture;
   varying vec3 color;
   void main(){
    float u=max(0.,1.-2.*length(gl_PointCoord-.5));
    gl_FragColor=vec4(color,u*u*smoothstep(0.,.62,fracture)*.69);
   }`,
    })
    const cloud = new T.Points(g, m)
    cloud.frustumCulled = false
    this.scene.add(cloud)
    return cloud
  }
  render(f: Frame) {
    this.camera.aspect = f.aspect
    this.camera.updateProjectionMatrix()
    if (this.cloud) {
      this.cloud.visible = this.uniforms.fracture.value > 0.002
      const total = this.cloud.geometry.getAttribute('position').count
      this.cloud.geometry.setDrawRange(0, Math.floor(total * (0.4 + 0.2 * f.quality)))
      this.metrics.fragments = this.cloud.visible ? this.cloud.geometry.drawRange.count : 0
    }
    for (const parent of this.moving) parent.updateWorldMatrix(true, true)
    for (const b of this.batches) {
      if (b.reflection) b.reflection.visible = f.quality > 0 || !b.dynamic
      if (!b.dynamic) continue
      for (let i = 0; i < b.items.length; i++) {
        const { node, material } = b.items[i]
        b.mesh.setMatrixAt(i, node.matrixWorld)
        b.finish.setY(i, node.emission ?? material[2])
      }
      b.mesh.instanceMatrix.needsUpdate = true
      b.finish.needsUpdate = true
    }
  }
  dispose() {
    const geometries = new Set<T.BufferGeometry>([...Object.values(this.geometry), ...this.paths.values()])
    const materials = new Set<T.Material>([this.mat, this.shine, this.reflected])
    this.scene.traverse((mesh) => {
      if (mesh instanceof T.Mesh || mesh instanceof T.Points) {
        geometries.add(mesh.geometry)
        if (!Array.isArray(mesh.material)) materials.add(mesh.material)
        if (mesh instanceof T.InstancedMesh) mesh.dispose()
      }
    })
    geometries.forEach((g) => g.dispose())
    materials.forEach((m) => m.dispose())
    this.scene.clear()
    this.root.clear()
  }
}
