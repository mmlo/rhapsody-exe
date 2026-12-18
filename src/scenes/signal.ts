import {fourier} from './fourier'
import type { Frame } from '../types'
import type { Transport } from '../audio/transport'
import { rng, type Options } from '../engine/options'
const tau = 2 * Math.PI
// Backdrop is deterministic and static. Retain one copy per canvas, independent of playback length.
const skies = new WeakMap<CanvasRenderingContext2D, { key: string; layer: HTMLCanvasElement }>()
function sky(c: CanvasRenderingContext2D, w: number, h: number, ch: number, seed: number) {
  const key = [w, h, ch, seed].join()
  const cached = skies.get(c)
  if (cached?.key === key) return cached.layer
  const layer = document.createElement('canvas')
  layer.width = Math.round(w)
  layer.height = Math.round(h)
  const b = layer.getContext('2d')!,
    random = rng(seed)
  const grad = b.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) * 0.77)
  grad.addColorStop(0, ch === 1 ? '#0b56694d' : '#68402044')
  grad.addColorStop(1, 'transparent')
  b.fillStyle = grad
  b.fillRect(0, 0, w, h)
  b.fillStyle = ch === 1 ? '#75ecff46' : '#ffe0ac46'
  for (let i = 0; i < 1000; i++) {
    b.beginPath()
    b.arc(w * random(), h * random(), 0.85 * random(), 0, tau)
    b.fill()
  }
  skies.set(c, { key, layer })
  return layer
}
export function signal(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  f: Frame,
  ch: number,
  a: Transport,
  count: number,
  solo: number,
  o: Options,
) {
  const sz = Math.min(w, h),
    t = f.local * f.motion,
    random = rng(o.seed),
    small = w < h * 0.82
  const gold = '#ffe0ac',
    blue = '#75ecff'
  c.fillStyle = '#040508'
  c.fillRect(0, 0, w, h)
  c.save()
  c.translate(w * (0.5 + 0.2 * f.x), h * (0.5 + 0.15 * f.y))
  c.scale(f.zoom, f.zoom)
  function orb(x: number, y: number, r: number, col: string, fill = false) {
    c.beginPath()
    c.arc(x, y, Math.max(0.01, r), 0, tau)
    if (fill) {
      c.fillStyle = col
      c.fill()
    } else {
      c.strokeStyle = col
      c.stroke()
    }
  }
  function glow(x: number, y: number, r: number, col: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function line(x: number, y: number, X: number, Y: number, col: string) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.strokeStyle = col
    c.stroke()
  }
  c.lineWidth = 0.8
  const digit = (s: string) => {
    c.fillStyle = '#fff'
    c.font = '300 ' + Math.ceil(sz * 0.061) + 'px "IBM Plex Mono"'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.shadowColor = '#ffdda9'
    c.shadowBlur = 18
    c.fillText(s, 0, 0)
    c.shadowBlur = 0
  }
  // Symmetric sample-to-bit transition. Quantize the decoded left channel to signed PCM16.
  function decode(progress:number,reverse=false){
    const smooth=(x:number)=>Math.min(1,Math.max(0,x))
    const data=a.buffer.getChannelData(0)
    const idx=Math.floor((f.motion?f.t:Math.floor(f.t*5)*.2)*a.buffer.sampleRate)
    const height=smooth((progress-.24)*3), expand=smooth(progress*4)
    const opacity=c.globalAlpha,n=small?16:32
    const dataAt=(v:number)=>data[Math.max(0,idx-512+Math.round(v*1024))]??0
    const amp=sz*.34*height*(reverse?Math.min(16,1/(.04+f.rms)):1)
    c.save()
    c.textAlign='center';c.font='13px "IBM Plex Mono"'
    c.globalCompositeOperation='lighter'
    if(progress>.44){
      c.beginPath()
      for(let j=0;j<=540;j++)c.lineTo((j/540-.5)*w*.94,-dataAt(j/540)*amp)
      c.lineWidth=1.6;c.strokeStyle='rgba(255,221,166,'+smooth((progress-.44)*3)+')';c.stroke()
    }
    for(let i=0;i<=n;i++){
      const v=i/n,x=(v-.5)*w*.94*expand,y=-dataAt(v)*amp
      const value=Math.max(-32768,Math.min(32767,Math.round(32768*dataAt(v))))
      const bits=(value&65535).toString(2).padStart(16,'0')
      c.globalAlpha=opacity*smooth(progress*10-Math.abs(v-.5)*4)
      line(x,0,x,y,'#ebbd7e64')
      glow(x,y,14,'#ffa54e55')
      orb(x,y,2.2,gold,true)
      for(let j=0;j<16;j++){
        c.fillStyle='rgba(255,230,187,'+(.86*(1-j/17)*smooth(1.5-progress*1.65))+')'
        c.fillText(bits[j],x,y+(i%2?-1:1)*(17+j*(11+4*height)))
      }
    }
    c.restore()
  }
  if (ch === 6) {
    c.fillStyle = '#000'
    c.fillRect(-w * 2, -h * 2, w * 4, h * 4)
    const phase=f.progress
    const k = Math.max(0, 1 - phase/.32)
    c.save()
    c.rotate(-0.29*k); c.scale(1,Math.max(.012,small?1.35*k:k))
    c.globalCompositeOperation = 'lighter'
    glow(0, 0, sz * 0.57 * k + 1, '#d88d563d')
    if (k > 0) {
      const core = sz * 0.098 * k
      for (let i = 0; i < 36; i++) {
        c.beginPath()
        for (let j = 0; j <= 190; j++) {
          const v = j / 190,
            angle = t * 2 + i * 1.047 + i * 0.003 + v * (5 + 3 * (1 - k)) + 0.13 * Math.sin(i * 0.74 + v * 7)
          const r = core + v * v * k * w * 0.73
          c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r * (0.84 - 0.38 * v))
        }
        c.lineWidth = 0.6 + random()
        c.strokeStyle = 'rgba(255,181,112,' + 0.26 * k + ')'
        c.stroke()
      }
      for (let j = 0; j < 2350; j++) {
        const v = random(),
          r = core + v * v * w * Math.sqrt(k) * 0.67,
          angle = v * 6 + random() * 0.5 + ((j % 6) * tau) / 6 + t * 2
        orb(r * Math.cos(angle), r * Math.sin(angle) * (0.86 - 0.39 * v), random() * 1.5 * k, gold, true)
      }
      orb(0, 0, core * 0.84, gold)
    }
    c.restore()
    if(phase>.12&&phase<.78){
      c.globalAlpha=Math.min(1,(phase-.12)*6)
      decode(Math.min(1,(.78-phase)/.43),true)
    }
    if(phase>.72){c.globalAlpha=Math.min(1,(phase-.72)*14);digit('0')}
  } else {
    c.globalAlpha = Math.min(1, f.local * 2)
    if(ch!==0||f.progress>.085)c.drawImage(sky(c, w, h, ch, o.seed), -w / 2, -h / 2, w, h)
    c.globalAlpha = 1
    if (ch === 0) {
      if(f.progress<.085){c.fillStyle='#000';c.fillRect(-w,-h,w*2,h*2)}
      const samples = a.buffer.getChannelData(0),
        start = Math.floor((f.motion ? f.t : Math.floor(f.t * 4) * 0.25) * a.buffer.sampleRate)
      const q = Math.max(0, Math.min(1, (f.progress - .22) / .17))
      if (f.progress < .085) {
        c.globalAlpha = Math.min(1, f.local * 2)
        digit(f.progress<.044?'0':'1')
      } else {
        if(f.progress<.34){
          c.globalAlpha=Math.min(1,(.34-f.progress)/.09)
          decode(Math.min(1,(f.progress-.085)/.16))
        }
        c.globalAlpha=q
        if(f.motion&&f.progress>.8){
          const dive=((f.progress-.8)*5)**3
          c.scale(1+dive*2,1+dive*2);c.rotate(dive*.28)
        }
        c.globalCompositeOperation = 'lighter'
        const depth = Math.floor((20 + f.quality * 11) * q)
        for (let j = depth; j >= 0; j--) {
          const v = j / Math.max(1, depth)
          const yAt = (x: number) => {
            const amp = samples[start + Math.floor(x * 1152) + j * 5] || 0
            const r = (x - 0.5) * tau
            return (
              sz *
              ((0.1 + 0.086 * v) * Math.sin(r * 1.6 - 3 * v + t * 0.78) * Math.sin(x * Math.PI) +
                0.27 * amp * (1 - v) +
                0.23 * (v - 0.5) * Math.cos(r * 1.1 + t * 0.55 + v * 3)) *
              q
            )
          }
          if (q > 0.05) {
            c.lineWidth = j === 0 ? 1.6 : 0.74
            c.strokeStyle =
              j === 0
                ? '#fff1cd'
                : 'rgba(252,' + Math.floor(205 - v * 90) + ',89,' + (0.07 + 0.28 * (1 - v) ** 3) * q + ')'
            c.beginPath()
            const density = j === 0 ? 560 : 240 + f.quality * 48
            for (let i = 0; i <= density; i++) {
              const x = i / density
              c.lineTo((x - 0.5) * w * (1 - 0.32 * v), yAt(x))
            }
            c.stroke()
          }
          for (let i = 0; i < 64; i++) {
            const x = i / 64,
              X = (x - 0.5) * w * (1 - 0.32 * v),
              Y = yAt(x)
            if (!j) {
              glow(X, Y, 20, '#ff98242a')
              orb(X, Y, 1.8, gold, true)
            }
            if (
              i % Math.max(1, Math.ceil(880 / w)) === 0 &&
              j % 4 === 0 &&
              Math.abs(x - 0.5) < 0.03 + f.local * 0.14
            ) {
              c.font = (j === 0 ? 14 : 10) + 'px "IBM Plex Mono"'
              c.fillStyle = j ? '#ffe9b339' : '#ffeec9'
              c.fillText((samples[start + i * 9 + j] || 0) > 0 ? '1' : '0', X, Y - 11 + v * 24)
            }
          }
        }
      }
    } else if (ch === 1) {
      fourier(c,w,h,f,a,count,solo)
    } else {
      // Software projection for devices without a WebGL2 context.
      const n = Math.floor((1800 + f.quality * 600) * o.count),
        m = (sz * 0.14 * o.mass) / o.distance
      c.globalCompositeOperation = 'lighter'
      if (ch === 2 || ch === 3) {
        for (let j = 14; j >= 0; j--) {
          const r = (sz * 1.7) / (j + 2),
            x = Math.sin(j + t * 0.5) * r * 0.04
          if (ch === 2) {
            for (let i = -3; i < 4; i++) {
              const y = 0.38 * r * Math.sin(i + t) + r * 0.16 * f.pulse * Math.cos(i),
                X = x + i * r * 0.31
              line(X, y, X, y + r * 0.42, gold)
              orb(X, y, r * 0.1, gold)
              orb(X, y, r * 0.035, gold, true)
            }
          } else {
            c.strokeStyle = '#e3aefe88'
            c.beginPath()
            c.moveTo(x - r, h)
            c.lineTo(x - r, 0)
            c.quadraticCurveTo(x - r, -r, x, -1.35 * r)
            c.quadraticCurveTo(x + r, -r, x + r, 0)
            c.lineTo(x + r, h)
            c.stroke()
            orb(x, 0, r * (0.32 + f.rms * 0.14), '#c390ff9e')
          }
        }
      } else {
        c.rotate(-0.21)
        for (let i = 0; i < n; i++) {
          const r = m * (0.1 + random() * 4.7),
            angle = (t * o.speed * o.spin) / (r / m + 0.5) + (i % 4) * 1.57 + r / m + random() * o.entropy
          const x = r * Math.cos(angle),
            y = r * Math.sin(angle) * 0.37
          const size = 0.35 + random() * 1.8
          c.fillStyle = ch === 5 ? '#ffab5189' : '#82bcffaa'
          c.fillRect(x, y, size, size)
        }
        if (ch === 5) {
          c.globalCompositeOperation = 'source-over'
          orb(0, 0, m, 'black', true)
          orb(0, 0, m, gold)
        }
      }
    }
  }
  c.restore()
}
