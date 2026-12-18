import { createPortal } from 'react-dom'
import { useEffect, useState, useRef } from 'react'
import type { NoteEvent, Score } from './types'
import type { Transport } from './audio/transport'
import type { Stage } from './engine/stage'
import { hz, pitchName, query, instrument, sectionName } from './engine/timeline'
import { keyFor, gravity, particleSources } from './scenes/worldEvents'
import { rng } from './engine/options'

const levels = [
  'Composition',
  'Section',
  'Instrument',
  'Phrase',
  'Note',
  'Spectrum',
  'Waveform',
  'Digital sample',
  'Binary',
  'Logic gates',
  'Microcosm',
  'Universe',
]
const niveis = [
  'Composição',
  'Seção',
  'Instrumento',
  'Frase',
  'Nota',
  'Espectro',
  'Forma de onda',
  'Amostra digital',
  'Binário',
  'Portas lógicas',
  'Microcosmo',
  'Universo',
]
function pcm(a: Transport, t: number) {
  const data = a.buffer.getChannelData(0)
  const index = Math.max(0, Math.min(data.length - 1, Math.round(t * a.buffer.sampleRate)))
  const sample = data[index],
    integer = Math.max(-32768, Math.min(32767, Math.round(sample * 32768)))
  return { data, index, sample, integer, bits: (integer & 65535).toString(2).padStart(16, '0') }
}

function Zoom({
  a,
  s,
  n,
  z,
  move,
  pt,
}: {
  a: Transport
  s: Score
  n: NoteEvent
  z: number
  move: (v: number) => void
  pt: boolean
}) {
  const el = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = el.current!,
      c = canvas.getContext('2d')!
    const draw = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = Math.min(2, devicePixelRatio)
      canvas.width = w * d
      canvas.height = h * d
      c.scale(d, d)
      const r = Math.min(w, h) * 0.38
      const t = n.time + n.duration * 0.32
      const { index, data, integer, bits } = pcm(a, t)
      const section = s.sections?.findLast((v) => v[0] <= t)?.[0] ?? s.starts.findLast((v) => v <= t) ?? 0
      const end = s.sections?.find((v) => v[0] > t)?.[0] ?? s.starts.find((v) => v > t) ?? s.duration
      c.fillStyle = '#04060b'
      c.fillRect(0, 0, w, h)
      c.translate(w / 2, h / 2)
      const fog = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.55)
      fog.addColorStop(0, '#0c34467a')
      fog.addColorStop(1, '#07172200')
      c.fillStyle = fog
      c.fillRect(-w / 2, -h / 2, w, h)
      const random = rng(1975)
      for (let j = 0; j < 1500; j++) {
        const dist = (random() + z * 0.07) % 1,
          angle = random() * 6.283
        c.fillStyle = 'rgba(155,215,255,' + dist * 0.34 + ')'
        c.fillRect(Math.cos(angle) * dist * w, Math.sin(angle) * dist * h, dist * 1.6, dist * 1.6)
      }
      function line(x: number, y: number, u: number, v: number, col = '#89ecfc') {
        c.strokeStyle = col
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(u, v)
        c.stroke()
      }
      c.fillStyle = '#f4d49d'
      c.textAlign = 'center'
      c.font = '13px "IBM Plex Mono"'
      const level = Math.round(z)
      c.fillText(
        String(level + 1).padStart(2, '0') + '   /   ' + (pt ? niveis : levels)[level].toUpperCase(),
        0,
        -h * 0.4,
      )
      c.fillStyle = '#acdeea'
      c.fillText(
        instrument(n.instrument, pt) + '   ·   ' + pitchName(n.midi) + '   ·   ' + n.time.toFixed(3) + ' s',
        0,
        h * 0.42,
      )
      for (let k = Math.floor(z); k <= Math.min(11, Math.ceil(z)); k++) {
        const scale = Math.pow(2, z - k)
        c.save()
        c.globalAlpha = 1 - Math.abs(z - k)
        c.scale(scale, scale)
        c.textAlign = 'center'
        c.fillStyle = '#f8d69d'
        c.font = '14px "IBM Plex Mono"'
        if (k <= 7) {
          for (let j = -4; j <= 4; j++) line(-w * 0.425, j * r * 0.17, w * 0.425, j * r * 0.17, '#a2d8ff1d')
          for (let j = -10; j <= 10; j++)
            line(j * w * 0.0425, -r * 0.68, j * w * 0.0425, r * 0.68, '#a2d8ff14')
        }
        if (k <= 4) {
          const len = [s.duration, end - section, 8, 2.5, n.duration * 1.6][k]
          const start = [0, section, t - len / 2, t - len / 2, t - len / 2][k]
          const X = (u: number) => w * 0.85 * ((u - start) / len - 0.5)
          for (const v of s.notes ?? []) {
            if (
              v.time + v.duration < start ||
              v.time > start + len ||
              (k >= 2 && v.instrument !== n.instrument)
            )
              continue
            c.fillStyle = v === n ? '#ffcd7f' : v.instrument === n.instrument ? '#74e4ff' : '#5cb2e64d'
            c.fillRect(
              X(v.time),
              ((60 - v.midi) * r) / 47,
              Math.max(1, (0.85 * w * v.duration) / len),
              Math.max(1.5, k * 1.8),
            )
          }
          line(X(t), -r, X(t), r, '#f8d69d')
          if (k === 0) for (const v of s.starts) line(X(v), -r * 0.8, X(v), r * 0.8, '#efd69d55')
          c.fillStyle = '#ffdb99'
          c.fillText(
            k === 1 ? sectionName(s, t, pt) : k === 4 ? pitchName(n.midi) : len.toFixed(2) + ' s',
            0,
            r * 0.93,
          )
        } else if (k === 5) {
          const components = a.components(t, 40),
            top = components[0]?.amplitude || 1
          for (let j = 0; j < components.length; j++) {
            const v = components[j],
              x = w * 0.8 * (j / 40 - 0.5)
            c.lineWidth = w * 0.012
            line(x, r * 0.5, x, r * (0.5 - (1.25 * v.amplitude) / top), j ? '#77d6ef' : '#ffcd7f')
          }
          c.fillText((components[0]?.frequency ?? 0).toFixed(1) + ' Hz', 0, r * 0.85)
        } else if (k === 6 || k === 7) {
          const len = k === 6 ? 580 : 10
          c.beginPath()
          for (let j = -len; j <= len; j++) {
            const x = (j * w * 0.42) / len,
              y = -r * data[index + j] || 0
            c.lineTo(x, y)
            if (k === 7) {
              c.fillStyle = j ? '#78f2ff' : '#ffc476'
              c.fillRect(x - 3, y - 3, 6, 6)
            }
          }
          c.strokeStyle = '#a7f4fc'
          c.stroke()
          c.fillStyle = '#ffdb99'
          c.fillText(k === 7 ? 'PCM 16   ' + integer : 'L   ' + a.buffer.sampleRate + ' Hz', 0, r * 0.78)
        } else if (k === 8 || k === 9) {
          const step = Math.min(36, w / 19)
          for (let j = 0; j < 16; j++) {
            const x = (j - 7.5) * step,
              b = +bits[j]
            c.fillStyle = b ? '#f4cb8f1a' : '#43729916'
            c.fillRect(x - step * 0.455, -step * 2, step * 0.91, step * 1.4)
            c.fillStyle = b ? '#ffe5ae' : '#6daacf'
            c.font = step * 0.82 + 'px "IBM Plex Mono"'
            c.fillText(bits[j], x, -step)
            if (k === 9) {
              const center = x + (j % 2 ? -0.5 : 0.5) * step
              line(x, -step * 0.7, center, step * 0.5)
              if (j % 2) {
                c.font = step * 0.55 + 'px "IBM Plex Mono"'
                c.fillText('XOR', center, step)
                c.fillText(String(b ^ +bits[j - 1]), center, step * 2)
              }
            }
          }
        } else {
          c.globalCompositeOperation = 'lighter'
          for (let i = 0; i < 5500; i++) {
            const u = random(),
              angle = u * 7 + (i % 4) * 1.571 + random() * 0.42
            const phi = k === 10 ? (i % 6) * 0.52 : 0
            const x = r * Math.cos(angle) * (k === 10 ? 0.68 : u * 1.42),
              y = r * Math.sin(angle) * (k === 10 ? 0.14 : u * 0.71)
            c.fillStyle = i % 6 ? '#64bdffaa' : '#ffd07b'
            c.fillRect(x * Math.cos(phi) - y * Math.sin(phi), x * Math.sin(phi) + y * Math.cos(phi), 1.5, 1.5)
          }
        }
        c.restore()
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [z, n, pt, s, a])
  const fingers = useRef(new Map<number, number[]>())
  return (
    <canvas
      ref={el}
      aria-label={pt ? 'Zoom infinito' : 'Infinite zoom'}
      className="layer inspecting zoomSurface"
      onWheel={(e) => move(z + e.deltaY * 0.0025)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        fingers.current.set(e.pointerId, [e.clientX, e.clientY])
      }}
      onLostPointerCapture={(e) => fingers.current.delete(e.pointerId)}
      onPointerMove={(e) => {
        const p = fingers.current.get(e.pointerId)
        if (!p) return
        const q = [...fingers.current.values()].find((v) => v !== p)
        const dist = (x: number, y: number) => (q ? Math.hypot(q[0] - x, q[1] - y) : 1)
        move(
          z +
            (q
              ? (dist(e.clientX, e.clientY) - dist(...(p as [number, number]))) * 0.018
              : (p[1] - e.clientY) * 0.009),
        )
        fingers.current.set(e.pointerId, [e.clientX, e.clientY])
      }}
    />
  )
}
export function Inspect({
  a,
  s,
  stage,
  pt,
  zoom,
  resume,
  switchMode,
}: {
  a: Transport
  s: Score
  stage?: Stage
  pt: boolean
  zoom: boolean
  resume: () => void
  switchMode: () => void
}) {
  const l = (a: string, b: string) => (pt ? b : a)
  const [selection, select] = useState<NoteEvent>(),
    [filter, setFilter] = useState('all'),
    [z, setZ] = useState(0)
  const move = (v: number) => setZ(Math.min(11, Math.max(0, v)))
  const { active, candidates } = query(s, a.time, filter)
  const [star, pick] = useState(-1)
  useEffect(() => {
    if (!stage || zoom) return
    stage.onPick = (id) => {
      stage.markParticle(id)
      pick(id)
      select(undefined)
      setFilter('all')
    }
    return () => {
      stage.onPick = undefined
      stage.markParticle(-1)
    }
  }, [stage, zoom])
  const particle = !zoom && stage?.canPick && stage.particle === star && star >= 0
  const clearStar = () => {
    pick(-1)
    if (stage && stage.particle >= 0) stage.markParticle(-1)
  }
  const n = particle ? particleSources(s, a.time)[star % 6] : (selection ?? candidates[0]),
    k = Math.round(z)
  const handle = useRef<OscillatorNode | null>(null)
  useEffect(
    () => () => {
      handle.current?.stop()
    },
    [],
  )
  const step = (delta: number) => {
    select(undefined)
    a.seek(a.time + delta)
  }
  const ring = Math.min(8, candidates.length)
  const time = n ? n.time + n.duration * 0.32 : a.time
  const sample = pcm(a, time)
  const choices = [...new Set(s.notes?.map((n) => n.instrument))]
  const projected = n && !particle && stage?.projectNote(n)
  const mapping = stage?.studio
    ? l('Studio gesture', 'Gesto do Studio')
    : [
        l('PCM · left channel', 'PCM · canal esquerdo'),
        l('FFT · mixed signal', 'FFT · sinal misturado'),
        l('Hammer and key', 'Martelo e tecla'),
        n?.instrument === 'vocals'
          ? l('Vocal resonator', 'Ressonador vocal')
          : l('Accompaniment', 'Acompanhamento'),
        l('Orbital anchor', 'Âncora orbital'),
        l('Disk energy · mixture', 'Energia do disco · mistura'),
        l('PCM · final decay', 'PCM · decaimento final'),
      ][stage?.chapter ?? 0]
  const pin = (i: number) => {
    const theta = (i * 2 * Math.PI) / ring + (stage?.x ?? 0),
      r = Math.min(37, 28 * (stage?.zoom ?? 1))
    return [50 + Math.sin(theta) * r, 47 - Math.cos(theta) * r + 5 * (stage?.y ?? 0)]
  }
  const selectedIndex = n ? candidates.indexOf(n) : -1

  const audition = () => {
    if (!n) return
    const ctx = a.context
    void ctx.resume()
    handle.current?.stop()
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime,
      d = Math.max(0.08, Math.min(n.duration, 2))
    osc.type = 'triangle'
    osc.frequency.value = hz(n.midi)
    n.bend.forEach((v, i) =>
      osc.frequency.linearRampToValueAtTime(hz(n.midi + v), t + (i * d) / n.bend.length),
    )
    gain.gain.value = 0
    gain.gain.linearRampToValueAtTime(a.muted ? 0 : (a.volume * n.velocity) / 510, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + d)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(t + d)
    handle.current = osc
  }
  return (
    <>
      {createPortal(
        zoom && n ? (
          <Zoom a={a} s={s} n={n} z={z} move={move} pt={pt} />
        ) : (
          <div className="layer inspecting pins">
            <svg width="100%" height="100%" aria-hidden="true">
              {Array.from({ length: ring }, (_, i) => {
                const [x, y] = pin(i),
                  [u, v] = pin((i + 1) % ring)
                return (
                  <line
                    key={i}
                    x1={x + '%'}
                    y1={y + '%'}
                    x2={u + '%'}
                    y2={v + '%'}
                    stroke="#99e6ff75"
                    strokeDasharray="3 7"
                  />
                )
              })}
              {projected && selectedIndex >= 0 && (
                <>
                  <line
                    x1={pin(selectedIndex)[0] + '%'}
                    y1={pin(selectedIndex)[1] + '%'}
                    x2={projected[0] + '%'}
                    y2={projected[1] + '%'}
                    stroke="#ffda93"
                  />
                  <circle
                    cx={projected[0] + '%'}
                    cy={projected[1] + '%'}
                    r={12}
                    stroke="#fff"
                    fill="#ffce694d"
                  />
                </>
              )}
            </svg>
            {candidates.slice(0, ring).map((v, i) => {
              const [x, y] = pin(i)
              return (
                <button
                  key={i}
                  aria-pressed={n === v}
                  onClick={() => {
                    clearStar()
                    select(v)
                  }}
                  style={{ left: x + '%', top: y + '%' }}
                >
                  {pitchName(v.midi)}
                </button>
              )
            })}
          </div>
        ),
        document.body,
      )}
      {zoom && n && (
        <>
          <div className="spread">
            <button onClick={() => move(k - 1)}>−</button>
            <b>
              {k + 1} / 12 · {(pt ? niveis : levels)[k]}
            </b>
            <button onClick={() => move(k + 1)}>+</button>
          </div>
          <input
            className="wide"
            aria-label="Zoom"
            type="range"
            min="0"
            max="11"
            step=".01"
            value={z}
            onChange={(e) => move(+e.target.value)}
          />
          <p>
            {k > 8
              ? l(
                  'Illustration · simplified logic and imaginary matter',
                  'Ilustração · lógica simplificada e matéria imaginária',
                )
              : l(
                  'Scroll, drag or pinch to travel. The spectrum and sample use the mixed signal.',
                  'Role, arraste ou use pinça. Espectro e amostra vêm da mistura.',
                )}
          </p>
          <pre>{'#' + sample.index + ' · ' + sample.sample.toFixed(6) + '\nPCM 16 · ' + sample.bits}</pre>
        </>
      )}
      {!zoom && stage?.canPick && (
        <p className="particle-help" aria-live="polite">
          {particle ? (
            <>
              <strong>
                {l('Particle', 'Partícula')} #{star}
              </strong>{' '}
              ·{' '}
              {l(
                'Brightness follows the latest attack and velocity. Gold trail shows 1 s of orbital motion with the current field held fixed.',
                'O brilho segue o último ataque e a intensidade. O rastro dourado simula 1 s de órbita com o campo atual fixo.',
              )}
            </>
          ) : (
            l(
              'Tap a star to inspect its orbit and hear its musical source. Drag to orbit.',
              'Toque em uma estrela para investigar a órbita e ouvir sua nota. Arraste para orbitar.',
            )
          )}
        </p>
      )}
      {!zoom && stage?.chapter === 1 && !stage.studio && (
        <p>
          {l('Tap a circle to inspect its spectrum bin', 'Toque em um círculo para inspecionar a componente')}{' '}
          · #{a.inspected} · {a.components(a.time, stage.count)[a.inspected - 1]?.frequency.toFixed(1)} Hz
        </p>
      )}
      <label className="spread">
        {l('Instrument', 'Instrumento')}
        <select
          value={filter}
          onChange={(e) => {
            clearStar()
            setFilter(e.target.value)
            select(undefined)
          }}
        >
          <option value="all">{l('All', 'Todos')}</option>
          {choices.map((v) => (
            <option key={v} value={v}>
              {instrument(v, pt)}
            </option>
          ))}
        </select>
      </label>
      <div className="spread">
        <button onClick={() => step(-0.04)}>−40 ms</button>
        <code>{a.time.toFixed(3)} s</code>
        <button onClick={() => step(0.04)}>+40 ms</button>
      </div>
      {n ? (
        <>
          <h3>
            {instrument(n.instrument, pt)} · {pitchName(n.midi)} · {hz(n.midi).toFixed(1)} Hz
          </h3>
          <p>
            {active.includes(n)
              ? l('Active', 'Ativa')
              : particle
                ? l('Last attack', 'Último ataque') + ' · −' + (a.time - n.time).toFixed(2) + ' s'
                : l('Nearby event', 'Evento próximo')}{' '}
            · {l('estimated', 'estimativa')} · MIDI {n.midi} · {n.velocity}/127
            <br />
            {n.time.toFixed(3)} s → {(n.time + n.duration).toFixed(3)} s · {Math.round(n.duration * 1000)} ms
          </p>
          {!particle && <p>{mapping}</p>}
          {stage?.chapter === 4 && projected && (
            <p className="mono">
              X {projected[0].toFixed(1)}% · Y {projected[1].toFixed(1)}% · {l('Gravity', 'Gravidade')}{' '}
              {stage.opts.gravity}
            </p>
          )}
          {stage?.chapter === 2 && !stage.studio && (
            <p className="mono">
              {l('Key', 'Tecla')} {keyFor(n.midi) + 1} · {l('Hammer launch', 'Partida do martelo')}{' '}
              {(n.time - 0.135).toFixed(3)} s · g {gravity}
            </p>
          )}
          {stage?.chapter === 3 && n.instrument === 'vocals' && (
            <p>
              {l('Resonator', 'Ressonador')} {1 + n.register * 3 + (n.midi % 3)}
            </p>
          )}
          {zoom && (
            <label className="spread">
              {l('Event', 'Evento')}
              <select
                value={Math.max(0, selectedIndex)}
                onChange={(e) => select(candidates[+e.target.value])}
              >
                {candidates.slice(0, 32).map((v, i) => (
                  <option value={i} key={i}>
                    {pitchName(v.midi)} · {v.time.toFixed(3)} s
                  </option>
                ))}
              </select>
            </label>
          )}
          <p>
            {!zoom &&
              !particle &&
              l(
                'The note ring maps events by proximity. Drag to orbit. Pitch bend in semitones',
                'O anel ordena os eventos por proximidade. Arraste para orbitar. Variação em semitons',
              )}
            {(zoom || particle) && l('Pitch bend', 'Variação tonal')} ·{' '}
            {n.bend.slice(0, 8).join(' → ') || '0'}
          </p>
          {stage && Object.keys(stage.metrics).length > 0 && (
            <pre>
              {Object.entries(stage.metrics)
                .slice(0, 6)
                .map(([k, v]) => k + ' ' + v.toFixed(3))
                .join('\n')}
            </pre>
          )}
          <div className="tabs">
            <button onClick={audition}>{l('Hear pitch', 'Ouvir altura')}</button>
            <button
              onClick={() => {
                clearStar()
                a.seek(n.time)
              }}
            >
              {l('Go to note', 'Ir à nota')}
            </button>
          </div>
        </>
      ) : (
        <p>{l('No pitched events detected', 'Nenhum evento tonal detectado')}</p>
      )}
      <button className="primary" onClick={switchMode}>
        {zoom ? l('Freeze the Song', 'Congelar a música') : l('Infinite Zoom', 'Zoom infinito')}
      </button>
      <button className="primary" onClick={resume}>
        {l('Resume', 'Retomar')}
      </button>
    </>
  )
}
