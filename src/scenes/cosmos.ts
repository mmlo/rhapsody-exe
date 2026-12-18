import * as T from 'three'
import type { Frame } from '../types'
import { rng, type Options } from '../engine/options.ts'
import { particleProbe } from './particleProbe.ts'
import { influences, particleSources } from './worldEvents.ts'

export const diskShader = `
uniform vec2 resolution;
uniform float time,energy,spin,mass,disk,lens,tilt,angle,phase,heat,turbulence;
uniform vec2 offset;
uniform float infall;
float hash(vec2 p){
 vec3 a=fract(p.xyx*.1031);
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float clouds(vec2 p){
 return .53*noise(p)+.27*noise(p*2.13)+.13*noise(p*4.26)+.07*noise(p*8.);
}
vec3 band(float r,float a,float v){
 float slow=sqrt(max(.01,1.-1./max(1.,r)));
 float t=a+spin*time*slow/(.4+r*.4);
 float temp=pow(1.5/max(1.5,r),.75);
 float beta=clamp(v*.39*sqrt(1.5/max(1.5,r)),-.42,.42);
 float shift=sqrt((1.+beta)/(1.-beta));
 float f=clouds(vec2(r*27.+2.*sin(5.*t)*turbulence,3.*sin(t)+r*4.));
 float rings=noise(vec2(r*140.,t+f));
 float q=smoothstep(1.31,1.62,r)*exp(-max(0.,r-1.58)*.62);
 float hot=(.24+f*f*2.+rings*.65)*q*(1.+energy*.4);
 vec3 tint=mix(vec3(.4,.57,1.),vec3(1.,.27,.045),heat);
 vec3 c=mix(tint,vec3(1.,.50,.18),.56+.25*v);
 c+=vec3(.26,.56,1.)*max(0.,v)*.54;
 c*=mix(vec3(1.,.35,.18),vec3(1.,1.06,1.12),temp);
 return c*hot*hot*(.85+.15*shift*shift*shift);
}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*resolution)/min(resolution.x,resolution.y);
 p-=offset;
 p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
 p/=mass;
 float r=max(.0001,length(p)), a=atan(p.y,p.x);
 vec2 sky=p*(1.-.84*lens/(r*r+.12));
 float dust=clouds(sky*1.45+time*.022);
 vec2 uv=sky*48.;
 float star=pow(hash(floor(uv)),48.)*exp(-75.*dot(fract(uv)-.5,fract(uv)-.5));
 vec3 c=vec3(.18,.10,.22)*pow(dust,4.)+vec3(1.,.82,.65)*star;
 float v=-p.x/r*clamp(spin,-1.,1.);
 // An indirect image of the far disk bends above and beneath the shadow.
 float bend=(r-1.)*(p.y>0.?3.1:6.8)/max(.1,lens)+.93;
 c+=band(bend,a,v)*smoothstep(.01,.35,abs(p.y)/r)*(p.y>0.?.96:.4)*disk;
 c+=vec3(1.,.52,.23)*(.13+.18*energy)*exp(-2.6*abs(r-1.06))*disk;
 c*=smoothstep(.992,1.01,r);
 c+=vec3(1.,.8,.52)*exp(-abs(r-1.018)*154.)*2.2*disk;
 float y=p.y/tilt, radius=length(vec2(p.x,y));
 float front=1.-smoothstep(-.12,.12,p.y);
 float warp=radius-.48*lens/max(1.,radius);
 // Material advects inward along a family of spirals. Shadow masks the final orbit.
 float orbit=atan(y,p.x);
 float cell=floor(12.*orbit);
 float speed=.35+.25*hash(vec2(cell,7.));
 float trail=fract(radius*.31+time*speed+hash(vec2(cell,3.)));
 float flecks=exp(-80.*trail)*pow(max(0.,cos(orbit*12.+log(max(.01,radius))*13.+spin*time)),18.);
 c+=disk*vec3(1.,.67,.31)*flecks*(1.+infall*2.)*smoothstep(1.,1.18,r)*exp(-radius*.23);
 vec3 plane=band(warp,atan(y,p.x),v);
 float mask=mix(smoothstep(1.25,1.85,r),1.,front);
 c+=plane*mask*disk+vec3(1.,.41,.14)*.085*exp(-abs(p.y)*2.8)*mask*disk;
 c=1.-exp(-c*1.55);
 gl_FragColor=vec4(pow(c,vec3(.82))*phase,1.);
}`
export const galaxyShader = `
uniform float clockTime,stepTime,chosen,accents[6];
#ifdef ID_PASS
 varying vec3 identifier;
#elif defined(TRAIL_PASS)
 varying float age;
#else
 varying float selected;
#endif
uniform float gravity,entropy,expansion,turbulence,energy,harmony,physics,heat,scale,collapse,shock,complexity,seed;
uniform float bass,bend,vocals,snare,snareAge,snareId,burst,kick;
uniform vec3 orbiters[6];
attribute vec3 variations;
varying vec3 color;
varying float opacity;
void main(){
 float time=clockTime;
 #ifdef ID_PASS
   int code=gl_VertexID+1;
   identifier=vec3(code%256,(code/256)%256,code/65536)/255.;
 #elif defined(TRAIL_PASS)
   age=float(gl_VertexID)/48.;
   time-=age*stepTime;
 #else
   selected=0.;
 #endif
 bool gas=variations.y>.83;
 bool center=variations.y>.815 && !gas;
 float s=position.x, arm=floor(position.z*4.);
 float r=.16+8.8*pow(s,1.32);
 float a=arm*1.5708+log(r+.1)*2.15+time*(.12+gravity*.34*inversesqrt(r+.12));
 float spread=entropy*(.035+.54*variations.z);
 a+=spread*position.y+seed+.17*sin(arm*7.+r*.87);
 a+=bass*.34*gravity/(1.+r)+bend*.23*smoothstep(1.,3.,r)*sin(arm+r*1.5);
 vec2 xy=vec2(cos(a),sin(a))*r;
 float wave=sin(4.*a+time+3.*r);
 // planar curl of sin(x+t)*sin(y-t)
 vec2 field=vec2(sin(xy.x+time)*cos(xy.y-time),-cos(xy.x+time)*sin(xy.y-time));
 xy+=field*(.05+spread)*turbulence*physics;
 float y=(variations.x-.5)*(.09+spread*3.2)+wave*.12*harmony;
 float shell=exp(-30.*abs(s-shock))*kick;
 if(gas){y+=(.27+.43*vocals)*position.y;xy+=(.27+.48*vocals)*field;}
 xy*=1.-bass*.16*gravity/(1.+r*.25);
 vec3 p=vec3(xy.x,y,xy.y)*expansion*(1.+shell*.12*physics+energy*.11);
 if(variations.y<.09)p=position.yxz*vec3(17.,19.,26.)-vec3(0.,9.5,13.);
 if(center)p=vec3(position.y,variations.x-.5,position.z-.5)*s*.84;
 bool spark=variations.y>.77 && variations.y<.815;
 if(spark){
   vec3 origin=vec3(cos(snareId*2.4)*3.,.1,sin(snareId*2.4)*3.)*expansion;
   p=mix(p,origin+vec3(position.y,variations.x-.5,position.z-.5)*min(snareAge,1.)*9.,smoothstep(.0,.14,snare));
 }
 p*=1.+burst*(.44+.81*variations.z);
 p.y+=burst*position.y*3.5;
 bool beacon=variations.y<0.;
 if(beacon)p=orbiters[int(-variations.y-1.)];
 p*=1.-collapse;
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 float big=pow(variations.z,14.);
 float size=(1.7+big*7.+complexity*1.1)*scale;
 if(gas)size*=8.;
 if(center)size*=4.;
 if(beacon)size=27.*scale;
 gl_PointSize=clamp(size*10./-mv.z,1.,gas?73.:45.);
 vec3 warm=mix(vec3(.95,.17,.06),vec3(1.,.71,.26),heat);
 vec3 cold=mix(vec3(.26,.09,1.),vec3(.065,.73,1.),variations.x);
 color=mix(cold,warm,(1.-smoothstep(.03,.4,s))+.11*heat);
 color+=vec3(shell*.65)+vec3(.25,.17,.34)*big;
 if(center)color=vec3(1.,.52,.18);
 if(gas)color=mix(color,vec3(.47,.10,.62),.32);
 opacity=(.54+energy*.46)*(.28+big*.45+.42*(1.-s))*(1.-collapse);
 if(gas)opacity*=.115;
 if(center)opacity*=.24;
 if(spark){color+=vec3(.8,.35,.16)*snare;opacity*=.42;}
 if(beacon){color=vec3(.78,.94,1.);opacity=1.-collapse;}
 #ifdef STARS
   float accent=accents[gl_VertexID%6];
   color+=vec3(.22,.18,.11)*accent;
   color+=.055*cos(vec3(.2,2.3,4.4)+float(gl_VertexID%6)+accents[gl_VertexID%6]);
   opacity*=.91+.32*accent;
   if(float(gl_VertexID)==chosen){selected=1.;gl_PointSize=34.;}
 #endif
}`
export function createCosmos() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.1, 100)
  const random = rng(1414),
    geometry = new T.BufferGeometry()
  const n = 155000,
    a = new Float32Array(n * 3),
    b = a.slice()
  for (let i = 0; i < a.length; i++) {
    a[i] = i % 3 === 1 ? 2 * random() - 1 : random()
    b[i] = random()
  }
  geometry.setAttribute('position', new T.BufferAttribute(a, 3))
  geometry.setAttribute('variations', new T.BufferAttribute(b, 3))
  const u: Record<string, T.IUniform> = {}
  for (const name of 'bass bend vocals snare snareAge snareId burst kick infall clockTime stepTime energy gravity entropy expansion turbulence harmony physics heat scale collapse shock complexity seed spin mass disk lens tilt angle phase'.split(
    ' ',
  ))
    u[name] = { value: 1 }
  u.time = { value: 0 }
  u.chosen = { value: -1 }
  u.accents = { value: new Float32Array(6) }
  const orbiters = Array.from({ length: 6 }, () => new T.Vector3())
  for (let i = 0; i < 6; i++) b[i * 3 + 1] = -i - 1
  u.orbiters = { value: orbiters }
  const metrics: Record<string, number> = {}
  const center = new T.Vector3()
  u.resolution = { value: new T.Vector2() }
  u.offset = { value: new T.Vector2() }
  const stars = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: '#define STARS\n' + galaxyShader,
      fragmentShader: `
 varying vec3 color;
 varying float selected;
 varying float opacity;
 void main(){
 vec2 p=gl_PointCoord-.5;
 if(selected>.5){
   float r=length(p);
   gl_FragColor=vec4(1.,.78,.39,1.-smoothstep(.018,.049,abs(r-.416))+exp(-r*r*250.));
   return;
 }
 float d=dot(p,p);
 gl_FragColor=vec4(color,opacity*(exp(-d*75.)+exp(-d*15.)*.24));
 }`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  stars.frustumCulled = false
  // Continuous filaments share the angular velocity and attraction law of the particles.
  const threads = new T.BufferGeometry(),
    samples: number[] = [],
    shapes: number[] = []
  for (let j = 0; j < 32; j++)
    for (let k = 1; k <= 350; k++)
      for (const idx of [k - 1, k]) {
        samples.push(0.06 + idx / 380, 0.23 * Math.sin(j * 29 + idx * 0.027), ((j % 4) + 0.5) / 4)
        shapes.push(0.5 + 0.42 * Math.sin(j * 71), 0.54, 0.5 + 0.42 * Math.cos(j * 16))
      }
  threads.setAttribute('position', new T.Float32BufferAttribute(samples, 3))
  threads.setAttribute('variations', new T.Float32BufferAttribute(shapes, 3))
  const ribbons = new T.LineSegments(
    threads,
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: galaxyShader,
      fragmentShader:
        'varying vec3 color; varying float opacity; void main(){gl_FragColor=vec4(color,opacity*.40);}',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  ribbons.frustumCulled = false
  const plane = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: diskShader,
      depthTest: false,
      depthWrite: false,
    }),
  )
  plane.frustumCulled = false
  scene.add(stars, plane, ribbons)
  const probe = particleProbe(stars, scene, galaxyShader)
  return {
    scene,
    camera,
    metrics,
    probe,
    anchor(instrument: string) {
      const i = ['particle', 'bass', 'guitar', 'vocals', 'drums', 'piano'].indexOf(instrument)
      if (i < 1) return
      return orbiters[i].clone().multiplyScalar(1 - metrics.collapse)
    },
    update(f: Frame, o: Options, ch: number, w: number, h: number) {
      ribbons.visible = stars.visible = ch !== 5
      plane.visible = ch === 5
      const collapse =
        ch === 6
          ? Math.min(1, f.local / Math.min(3.2, (f.score.duration - f.t + f.local) * 0.44))
          : ch === 4
            ? Math.max(0, f.progress * 8 - 7) * 0.77
            : 0
      const time = f.local * o.speed * f.motion * 0.44
      const music = influences(f)
      if (ch === 4)
        particleSources(f.score, f.t).forEach((note, i) => {
          u.accents.value[i] = note
            ? (note.velocity / 127) * Math.exp(-5 * Math.max(0, f.t - note.time - note.duration))
            : 0
        })
      const drive = o.speed === 0 ? 0 : o.sensitivity
      const burst =
        Math.exp(-Math.max(0, f.local - 0.16) * 0.88) * Math.min(1, f.local * 6) * drive * f.motion
      const params = {
        ...music,
        burst,
        infall: f.progress,
        bass: music.bass * drive,
        vocals: music.vocals * drive,
        bend: music.bend * drive,
        kick: Math.sqrt(music.kick) * drive,
        snare: music.snare * drive,
        ...o,
        time,
        clockTime: time,
        stepTime: o.speed * f.motion * 0.44,
        energy: f.rms * drive,
        turbulence: o.turbulence * (0.73 + 1.1 * f.flux * drive),
        complexity: o.complexity * (0.5 + music.density * drive),
        heat: o.temperature,
        scale: h / 830,
        collapse,
        shock: music.kickAge * o.propagation * 1.21,
        harmony: o.harmony * (0.4 + f.pitch * 0.002 * drive),
        expansion: o.expansion * (1 + f.width * 0.25 * drive),
        seed: o.seed * 0.014,
        mass: ((0.145 * o.mass * f.zoom) / o.distance) * (0.81 + 0.24 * f.progress + 0.02 * f.bass),
        angle: 0.22 + f.x + Math.sin(time * 0.3) * 0.12 * o.camera,
        tilt: 0.19 + f.y * 0.105 + 0.04 * Math.sin(time * 0.6) * o.camera,
        phase: 1,
      }
      for (const [k, v] of Object.entries(params)) if (u[k]) u[k].value = v
      u.resolution.value.set(w, h)
      u.offset.value.set(0.045 * f.x, 0.04 * f.y)
      const count = Math.floor([14000, 31000, 63000, 86000][f.quality] * o.count)
      geometry.setDrawRange(0, count)
      const strands = Math.min(
        32,
        Math.round((8 + music.density * drive * 14 + 3 * f.quality) * o.complexity),
      )
      threads.setDrawRange(0, strands * 700)
      const targets = ['particle', 'bass', 'guitar', 'vocals', 'drums', 'piano']
      const targetIndex = targets.indexOf(f.target ?? '')
      const levels = [1, music.bass, music.guitar, music.vocals, music.drums, music.piano]
      for (let i = 0; i < 6; i++) {
        const r = (1.2 + i * 0.63) * (1 + levels[i] * 0.23 * drive) * params.expansion
        const a = i * 2.4 + params.seed + time * (0.12 + (o.gravity * 0.34) / Math.sqrt(0.12 + r))
        orbiters[i].set(r * Math.cos(a), 0.55 * Math.sin(a * 2.3) + levels[i] * 0.6 * drive, r * Math.sin(a))
      }
      center.set(0, 0, 0)
      if (targetIndex >= 0) center.copy(orbiters[targetIndex]).multiplyScalar(1 - collapse)
      Object.assign(metrics, music, {
        targetIndex,
        strands,
        shock: params.shock,
        burst,
        collapse,
        radius: params.mass,
      })
      const yaw = f.x * 2.8 + time * 0.054 * o.camera,
        pitch = 0.46 + f.y + 0.235 * Math.sin(time * 0.45) * o.camera
      const z = ((f.aspect < 1 ? 14 : 10) / f.zoom) * (targetIndex >= 0 ? 0.38 : 1)
      camera.position.set(
        Math.sin(yaw) * z * Math.cos(pitch),
        Math.sin(pitch) * z,
        Math.cos(yaw) * z * Math.cos(pitch),
      )
      camera.position.add(center)
      camera.aspect = f.aspect
      camera.updateProjectionMatrix()
      camera.lookAt(center)
      camera.rotateZ(0.28 + f.x * 0.3)
      return plane.visible ? 0 : count
    },
    dispose() {
      probe.dispose()
      threads.dispose()
      ribbons.material.dispose()
      geometry.dispose()
      stars.material.dispose()
      plane.geometry.dispose()
      plane.material.dispose()
    },
  }
}
