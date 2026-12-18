import { useEffect, useMemo, useRef, useState, useReducer } from 'react'
import {
  Play,
  Pause,
  ArrowRight,
  ArrowLeft,
  Menu,
  X,
  Headphones,
  ChevronRight,
  ChevronLeft,
  Volume2,
  VolumeX,
  AudioLines,
  AudioWaveform,
  SlidersHorizontal,
  Maximize,
  ShieldCheck,
  Unplug,
  SkipForward,
  Compass,
  Music,
  Layers3,
  RotateCcw,
} from 'lucide-react'
import type { Score } from '../types'
import type { Transport } from '../audio/transport'
import { sectionName, hz, instrument } from '../engine/timeline'
import { RealityManager, names, sources, budgets } from './manager'
import { opening } from './drawing'
import { mount } from './stage'
import { Controls, Proof, Hold } from './Controls'
import './style.css'

const pad = (v: number) => String(Math.floor(v)).padStart(2, '0')
export const stamp = (t: number) => pad(t / 60) + ':' + pad(t % 60)
type Props = {
  a: Transport
  score?: Score
  pt: boolean
  lang: (p: boolean) => void
  progress: number
  error: string
  local: string
  legacy: (key: string) => void
  retry: () => void
}
const icons = [
  AudioLines,
  Layers3,
  Music,
  SlidersHorizontal,
  AudioWaveform,
  Compass,
  AudioLines,
  Music,
  AudioWaveform,
  Layers3,
]
function intro(m: RealityManager) {
  const l = m.l.bind(m),
    n = (m.s.notes?.length ?? 0).toLocaleString(m.pt ? 'pt-BR' : 'en')
  const headlines = [
    l('One recording.', 'Uma gravação.'),
    l('What if we take it apart?', 'E se separarmos o som?'),
    n + l(' musical events.', ' eventos musicais.'),
    l('Code takes over.', 'O código assume.'),
    l('Now let the machine play.', 'Agora a máquina toca.'),
  ]
  const sub = [
    l('Listen to the complete mix.', 'Ouça a mixagem original.'),
    m.hasLayers
      ? m.pending === 1
        ? l('Preparing the six layers…', 'Preparando as seis camadas…')
        : m.notice || l('Six layers, one song.', 'Seis camadas, uma música.')
      : l('Following the pitch of your recording.', 'Seguindo a altura do áudio.'),
    l(
      'Each mark carries a pitch, a start time and a duration.',
      'Cada traço tem uma altura, um início e uma duração.',
    ),
    l('The notes drive synthetic instruments.', 'As notas controlam instrumentos sintetizados.'),
    l('Every impact makes a sound.', 'Cada impacto produz um som.'),
  ]
  return [headlines[m.phase], sub[m.phase]]
}
function caption(m: RealityManager) {
  const { id, a, hero: v } = m,
    l = m.l.bind(m),
    p = m.proof
  if (m.pending === 1 && m.hasLayers)
    return l('Loading tracks · ', 'Carregando pistas · ') + (p?.stemCount ?? 0) + '/6'
  if (m.pending >= 0) return l('Preparing ', 'Preparando ') + names[m.pending][+m.pt] + '…'
  if (m.compare >= 0)
    return l('Listening to the original · release to return', 'Ouvindo o original · solte para voltar')
  if (m.notice && !(id === 1 && m.auto && m.elapsed > 14)) return m.notice
  if (m.finale) return l('Ten ways to play the same song.', 'Dez formas de tocar a mesma música.')
  switch (id) {
    case 0:
      return [a.buffer.sampleRate / 1000 + ' kHz', stamp(a.duration), sectionName(m.s, a.time, m.pt)]
        .filter((v) => v !== '—')
        .join('  ·  ')
    case 1:
      return m.hasLayers
        ? l(
            'Tap a track to isolate it. Drag to move its sound.',
            'Toque para isolar uma pista. Arraste para mover o som.',
          )
        : l('Estimated notes from a local file.', 'Notas estimadas de um arquivo local.')
    case 2:
      return (
        (p?.voices ?? 0) +
        l(' voices playing · each line is a note', ' vozes tocando · cada linha é uma nota')
      )
    case 3:
      return v
        ? '#' +
            v.id +
            '  ·  ' +
            instrument(v.instrument, m.pt) +
            '  ·  ' +
            hz(v.midi).toFixed(1) +
            ' Hz  ·  ' +
            v.time.toFixed(2) +
            ' s'
        : l('A strike becomes a note.', 'Um impacto vira nota.')
    case 4:
      return (
        (m.elapsed < 1.5
          ? l('Drag the dial toward 600 Hz', 'Arraste o seletor até 600 Hz')
          : m.strength < 0.75
            ? l('1975 · Tuning…', '1975 · Sintonizando…')
            : m.radioMode === 'pulse'
              ? l('Pulsed melody', 'Melodia pulsada')
              : m.message || l('Decoding…', 'Decodificando…')) +
        '  ·  ' +
        Math.round(a.radio.tune) +
        ' Hz'
      )
    case 5:
      return l('How many sine waves can rebuild this song?', 'Quantas ondas senoidais recriam esta música?')
    case 6:
      return p?.instructions?.at(-1) ?? l('A chip plays the score.', 'Um chip toca a partitura.')
    case 7:
      return l('One pin, one note. Turn the cylinder.', 'Um pino, uma nota. Gire o cilindro.')
    case 8:
      return (
        l('Two states, a whole song.', 'Dois estados, uma música inteira.') +
        '  ·  ' +
        ((p?.density ?? 0) * 100).toFixed(0) +
        '% 1'
      )
    case 9:
      return (
        l('Only delivered notes play.', 'Só tocam as notas que chegam.') +
        '  ·  ' +
        m.plan.dropped +
        l(' lost', ' perdidas')
      )
  }
}
export function Experience({ a, score, pt, lang, progress, error, legacy, local, retry }: Props) {
  const m = useMemo(() => (score ? new RealityManager(a, score) : undefined), [a, score])
  const [panel, set] = useState(''),
    [live, enter] = useState(false),
    [msg, say] = useState('')
  const [, render] = useReducer((n) => n + 1, 0)
  const ref = useRef<HTMLCanvasElement>(null),
    drawer = useRef<HTMLDivElement>(null)
  const l = (en: string, br: string) => (pt ? br : en)
  if (m) m.pt = pt
  const track = local || (__PRIVATE__ ? 'Bohemian Rhapsody' : 'Orbital Nocturne')
  const open = (p: string) => set(panel === p ? '' : p)
  const close = () => set('')
  const full = () =>
    void (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    ).catch(() => {})
  const start = async (g: boolean, id = 0) => {
    if (!m) return
    if (m.active) await m.dispose()
    close()
    enter(true)
    try {
      await m.begin(g, id)
    } catch (e) {
      say(String(e))
    }
  }
  const exit = async (key = '') => {
    close()
    if (m?.active) await m.dispose()
    enter(false)
    if (key) legacy(key)
  }
  const share = async () => {
    const url = location.origin + location.pathname + '?reality=' + (m?.id ?? 0) + '&t=' + a.time.toFixed(2)
    try {
      await navigator.clipboard.writeText(url)
      say(l('Local link copied', 'Link local copiado'))
    } catch {
      say(url)
    }
  }
  const toggle = () => {
    if (a.playing) a.pause()
    else if (m?.done) void start(m.guided, m.id)
    else void a.play()
  }
  const select = (id: number) => {
    id = (id + 10) % 10
    close()
    if (!live || m?.done) void start(false, id)
    else void m?.select(id)
  }
  useEffect(() => {
    if (!m) return
    m.listen(render)
    if (import.meta.env.DEV) Object.assign(window, { v5: { manager: m } })
    return () => {
      m.listen(() => {})
      if (m.active) void m.dispose()
    }
  }, [m])
  useEffect(() => {
    if (!ref.current) return
    return live && m ? mount(ref.current, m) : opening(ref.current, m)
  }, [m, live])
  useEffect(() => {
    if (panel) {
      drawer.current?.scrollTo(0, 0)
      drawer.current?.querySelector('button')?.focus({ preventScroll: true })
    }
  }, [panel])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (panel) close()
        else if (live) void exit()
        return
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return
      if (e.key === 'F1') {
        e.preventDefault()
        void exit('engineering')
        return
      }
      if (!live || !m) return
      if (m.intro && e.code !== 'Space' && e.key !== 'm') return
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        toggle()
      }
      if (e.key === 'ArrowRight') select(m.id + 1)
      if (e.key === 'ArrowLeft') select(m.id - 1)
      if (/^\d$/.test(e.key)) select((+e.key + 9) % 10)
      if (e.key.toLowerCase() === 'o' && !e.repeat) void m.hold(true)
      if (e.key === 'p') open('proof')
      if (e.key === 'b') open('break')
      if (e.key === 'm') a.setMuted(!a.muted)
    }
    const release = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'o') void m?.hold(false)
    }
    const blur = () => void m?.hold(false)
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', blur)
    }
  })
  useEffect(() => {
    if (!msg) return
    const id = setTimeout(() => say(''), 4000)
    return () => clearTimeout(id)
  }, [msg])
  const reality = m?.compare !== undefined && m.compare >= 0 ? 0 : (m?.id ?? 0)
  const title = names[reality][+pt],
    phase = m?.intro ? intro(m) : []
  const menu = [
    ['cinema', l('Cinematic journey', 'Viagem cinematográfica')],
    ['studio', 'Studio'],
    ['engineering', l('Engineering', 'Engenharia')],
    ['fourier', 'Fourier Lab'],
    ['radio', 'Transmission 1975'],
    ['sandbox', 'Reality Engine'],
    ['freeze', l('Freeze the song', 'Congelar a música')],
    ['zoom', l('Infinite Zoom', 'Zoom infinito')],
    ['settings', l('Settings & local file', 'Configurações e arquivo local')],
  ]
  return (
    <div className={'v5 ' + (live ? 'v-live' : 'v-home') + (panel ? ' v-expanded' : '')}>
      <canvas
        key={live ? 'performance' : 'poster'}
        className="v-render"
        ref={ref}
        aria-label={live ? title : l('Sound wave', 'Onda sonora')}
      />
      <div className="v-top">
        <button className="v-brand" aria-label={l('Home', 'Início')} onClick={() => exit()}>
          <svg width="38" height="33" viewBox="0 0 38 33">
            {[5, 12, 23, 31, 19, 9, 16, 7].map((n, i) => (
              <path
                key={i}
                d={'M' + (2 + i * 4.6) + ' ' + (16 - n / 2) + 'v' + n}
                stroke="currentColor"
                strokeWidth={2.4}
                strokeLinecap="round"
              />
            ))}
          </svg>
          <span>
            RHAPSODY<span>.EXE</span>
          </span>
        </button>
        <div className="v-tools">
          {live && m && (
            <button className="v-source" onClick={() => open('proof')}>
              <i />
              {m.isolated
                ? l('Original off · Code', 'Original desligado · Código')
                : reality === 1 && !m.hasLayers
                  ? l('Estimated notes', 'Notas estimadas')
                  : sources[reality][+pt]}
            </button>
          )}
          <button
            onClick={() => lang(!pt)}
            aria-label={pt ? 'Switch to English' : 'Mudar para português'}
            className="v-lang"
          >
            {pt ? 'PT' : 'EN'}
          </button>
          {document.fullscreenEnabled && (
            <button className="v-full" aria-label={l('Full screen', 'Tela cheia')} onClick={full}>
              <Maximize />
            </button>
          )}
          <button aria-label="Menu" onClick={() => open('menu')} className="v-menu">
            <Menu />
          </button>
        </div>
      </div>
      {!live ? (
        <>
          <div className="v-poster">
            <div className="v-eyebrow">
              <b />
              {l('An interactive listening experience', 'Uma experiência sonora interativa')}
              <b />
            </div>
            <h1>
              {l('One song.', 'Uma música.')} <em>{l('Ten realities.', 'Dez realidades.')}</em>
            </h1>
            <p>
              {l(
                'What if you could take a song apart and rebuild it with mathematics, machines and code?',
                'E se você pudesse desmontar uma música e reconstruí-la com matemática, máquinas e código?',
              )}
            </p>
          </div>
          <div className="v-actions">
            <button
              className="v-start v-gold"
              disabled={!m && !error}
              onClick={() => (error ? retry() : start(true))}
            >
              <Play fill="currentColor" />
              {error
                ? l('Retry', 'Tentar novamente')
                : !m
                  ? l('Preparing ', 'Preparando ') + progress + '%'
                  : l('Start experience', 'Iniciar experiência')}
            </button>
            <button
              className="v-free"
              disabled={!m}
              onClick={() =>
                start(
                  false,
                  Math.max(
                    0,
                    Math.min(9, Math.trunc(Number(new URLSearchParams(location.search).get('reality')) || 0)),
                  ),
                )
              }
            >
              {l('Explore freely', 'Explorar livremente')} <ArrowRight />
            </button>
          </div>
          <div className="v-meta">
            <div className="v-track">
              <span className="v-vinyl" />
              <span>
                {track}
                <small>
                  {local
                    ? l('Local audio', 'Áudio local')
                    : __PRIVATE__
                      ? 'Queen · 1975'
                      : l('Original demo', 'Demonstração autoral')}
                </small>
              </span>
            </div>
            <span className="v-recommend">
              <Headphones />
              {l('Headphones recommended', 'Recomendamos fones de ouvido')}
            </span>
          </div>
        </>
      ) : (
        m && (
          <>
            {m.done ? (
              <div className="v-ending">
                <div className="v-eyebrow">
                  {l(
                    'One song. Ten realities. One extraordinary question.',
                    'Uma música. Dez realidades. Uma pergunta extraordinária.',
                  )}
                </div>
                <h2>
                  {l(
                    'How many ways can you rebuild music?',
                    'De quantas formas você pode reconstruir a música?',
                  )}
                </h2>
                <p>
                  {track} ·{' '}
                  {l(
                    'Real-time graphics and synthesis · Built with Codex',
                    'Gráficos e síntese em tempo real · Criado com Codex',
                  )}
                </p>
                <button className="v-gold" onClick={() => start(true)}>
                  <RotateCcw />
                  {l('Experience again', 'Rever')}
                </button>
                <button onClick={() => open('switch')}>
                  {l('Explore realities', 'Explorar realidades')}
                </button>
                <button
                  onClick={async () => {
                    await start(false, 3)
                    set('break')
                  }}
                >
                  {l('Break the machine', 'Quebrar a máquina')}
                </button>
                <button onClick={() => open('about')}>{l('How it works', 'Como funciona')}</button>
                <button onClick={share}>{l('Share', 'Compartilhar')}</button>
              </div>
            ) : (
              <>
                <div className={'v-heading ' + (m.intro ? 'v-intro' : '')}>
                  <div className="v-eyebrow">
                    {m.intro
                      ? l('Preview · selected excerpt', 'Prévia · trecho selecionado') +
                        '  ' +
                        stamp(m.progress) +
                        ' / 00:30'
                      : m.finale
                        ? l('All ten realities', 'As dez realidades')
                        : (m.guided ? l('Guided', 'Guiado') : l('Exploring', 'Exploração')) +
                          '   /   ' +
                          pad(reality + 1) +
                          ' — 10'}
                  </div>
                  <h2>{m.intro ? phase[0] : m.finale ? l('One song.', 'Uma música.') : title}</h2>
                  <div className="v-caption">{m.intro ? phase[1] : caption(m)}</div>
                  {!m.intro && !m.guided && (
                    <button className="v-resume" onClick={() => m.resumeGuide()}>
                      {l('Resume guide', 'Retomar guia')} <Play />
                    </button>
                  )}
                  {m.intro && m.isolated && (
                    <strong>
                      {l(
                        'ORIGINAL RECORDING OFF · SOUND GENERATED BY CODE',
                        'GRAVAÇÃO DESLIGADA · SOM GERADO POR CÓDIGO',
                      )}
                    </strong>
                  )}
                </div>
                {m.intro ? (
                  <div className="v-skip">
                    <button disabled={m.pending === 1} onClick={toggle}>
                      {a.playing ? <Pause /> : <Play />}
                      {a.playing ? l('Pause', 'Pausar') : l('Play', 'Tocar')}
                    </button>
                    <button className="v-skip-btn" onClick={() => m.skip()}>
                      {l('Skip introduction', 'Pular introdução')} <SkipForward />
                    </button>
                    <div style={{ width: (100 * m.progress) / 30 + '%' }} />
                  </div>
                ) : (
                  <div className="v-deck">
                    {m.id === 5 && (
                      <label className="v-budget">
                        {l('One wave', 'Uma onda')}{' '}
                        <input
                          aria-label={l('Sine waves', 'Ondas senoidais')}
                          type="range"
                          min="0"
                          max={budgets.length - 1}
                          value={Math.max(0, budgets.indexOf(m.count))}
                          onPointerDown={() => m.snapshot()}
                          onKeyDown={() => m.snapshot()}
                          onChange={(e) => {
                            m.auto = false
                            m.setBudget(budgets[+e.target.value])
                          }}
                        />{' '}
                        <b>{m.count}</b> / 1025
                      </label>
                    )}
                    <div className="v-switch">
                      <button
                        className="v-prev"
                        aria-label={l('Previous reality', 'Realidade anterior')}
                        onClick={() => select(m.id - 1)}
                      >
                        <ChevronLeft />
                      </button>
                      <button className="v-dial" onClick={() => open('switch')}>
                        <span>{l('Switch reality', 'Trocar realidade')}</span>
                        <b>
                          {pad(m.id + 1)} · {names[m.id][+pt]}
                        </b>
                        <span className="v-notches">
                          {names.map((_, i) => (
                            <i key={i} className={m.id === i ? 'lit' : ''} />
                          ))}
                        </span>
                      </button>
                      <button
                        className="v-next"
                        aria-label={l('Next reality', 'Próxima realidade')}
                        onClick={() => select(m.id + 1)}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                    <div className="v-buttons">
                      {m.pending === 1 ? (
                        <button disabled>{l('Loading tracks…', 'Carregando pistas…')}</button>
                      ) : m.id === 0 ? (
                        <button className="v-take" onClick={() => select(1)}>
                          <Layers3 />
                          {l('Take it apart', 'Desmontar')}
                        </button>
                      ) : (
                        <Hold m={m} />
                      )}
                      <button className="v-proof" onClick={() => open('proof')}>
                        <ShieldCheck />
                        {l('Prove it · Sound source', 'Provar · Fonte do som')}
                      </button>
                      <button className="v-break" onClick={() => open('break')}>
                        <Unplug />
                        {l('Break the machine', 'Quebrar a máquina')}
                      </button>
                    </div>
                    <div className="v-scrub">
                      <button
                        className="v-play"
                        onClick={toggle}
                        aria-label={a.playing ? l('Pause', 'Pausar') : l('Play', 'Tocar')}
                      >
                        {a.playing ? <Pause /> : <Play fill="currentColor" />}
                      </button>
                      <span>{stamp(a.time)}</span>
                      <input
                        aria-label={l('Time', 'Tempo')}
                        type="range"
                        min={0}
                        max={a.duration}
                        step=".01"
                        value={a.time}
                        onChange={(e) => m.seek(+e.target.value)}
                      />
                      <span>{stamp(a.duration)}</span>
                      <button aria-label={l('Mute', 'Silenciar')} onClick={() => a.setMuted(!a.muted)}>
                        {a.muted ? <VolumeX /> : <Volume2 />}
                      </button>
                      <input
                        className="v-vol"
                        aria-label="Volume"
                        type="range"
                        min={0}
                        max={1}
                        step=".01"
                        value={a.volume}
                        onChange={(e) => a.setVolume(+e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )
      )}
      {panel && (
        <>
          <div className="v-shade" onClick={close} />
          <div className="v-drawer" role="dialog" aria-label={panel} ref={drawer}>
            <div className="v-dhead">
              <h3>
                {
                  {
                    menu: 'Menu',
                    proof: l('Prove it', 'Provar'),
                    break: l('Break the machine', 'Quebrar a máquina'),
                    switch: l('Switch reality', 'Trocar realidade'),
                    about: l('How it works', 'Como funciona'),
                  }[panel]
                }
              </h3>
              <button aria-label={l('Close', 'Fechar')} className="v-close" onClick={close}>
                <X />
              </button>
            </div>
            {panel === 'menu' && (
              <>
                <button className="v-row" onClick={() => start(true)} disabled={!m}>
                  {l('Guided experience', 'Experiência guiada')}
                  <Play />
                </button>
                <button className="v-row" onClick={() => set('switch')} disabled={!m}>
                  {l('Explore realities', 'Explorar realidades')}
                  <Compass />
                </button>
                <button className="v-row" onClick={() => set('about')}>
                  {l('How it works', 'Como funciona')}
                  <ChevronRight />
                </button>
                {menu.map(([k, label]) => (
                  <button key={k} disabled={!m && k !== 'settings'} className="v-row" onClick={() => exit(k)}>
                    {label}
                    <ChevronRight />
                  </button>
                ))}
                {m && (
                  <>
                    <label>
                      {l('Reduce motion', 'Reduzir movimento')}{' '}
                      <input
                        type="checkbox"
                        checked={m.reduced}
                        onChange={(e) => {
                          m.reduced = e.target.checked
                          render()
                        }}
                      />
                    </label>
                    <label>
                      {l('Graphics', 'Gráficos')}
                      <select
                        value={m.quality}
                        onChange={(e) => {
                          m.quality = +e.target.value
                          render()
                        }}
                      >
                        {[
                          'Auto',
                          l('Low', 'Baixo'),
                          l('Medium', 'Médio'),
                          l('High', 'Alto'),
                          'Canvas 2D',
                        ].map((v, i) => (
                          <option key={i} value={i - 1}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                <button className="v-row" onClick={share}>
                  {l('Copy local link', 'Copiar link local')}
                  <ArrowRight />
                </button>
              </>
            )}
            {panel === 'switch' &&
              names.map((n, i) => {
                const Icon = icons[i]
                return (
                  <button
                    key={i}
                    data-reality={i}
                    className="v-row"
                    aria-pressed={m?.id === i && live}
                    onClick={() => select(i)}
                  >
                    <small>{pad(i + 1)}</small>
                    <span>
                      {n[+pt]}
                      <small>{sources[i][+pt]}</small>
                    </span>
                    <Icon />
                  </button>
                )
              })}
            {panel === 'proof' && m && <Proof m={m} />}
            {panel === 'break' && m && <Controls m={m} change={select} />}
            {panel === 'about' && (
              <>
                <h4>
                  {l('Can a machine rebuild a masterpiece?', 'Uma máquina pode reconstruir uma obra-prima?')}
                </h4>
                <p>
                  {l(
                    'Listen to the original. Separate the instruments. Then hear the same notes played by code. Switch realities at any time without losing your place.',
                    'Ouça o original. Separe os instrumentos. Depois ouça as mesmas notas tocadas por código. Troque de realidade sem perder sua posição na música.',
                  )}
                </p>
                <p>
                  {l(
                    'Hold O to hear the original. Press P to see which audio paths are active. Press B to break a mechanism and hear the result. Use ← and → to explore.',
                    'Segure O para ouvir o original. Pressione P para conferir os caminhos do áudio. Pressione B para quebrar um mecanismo e ouvir o resultado. Explore com ← e →.',
                  )}
                </p>
                <p>
                  {l(
                    'The ten worlds share one clock. The seven original chapters and scientific tools are in the menu.',
                    'Os dez mundos usam um só relógio. Os sete capítulos originais e as ferramentas científicas ficam no menu.',
                  )}
                </p>
                <button className="v-gold" onClick={() => start(true)}>
                  {l('Start experience', 'Iniciar experiência')}
                </button>
              </>
            )}
          </div>
        </>
      )}
      {(error || m?.error || msg) && (
        <div role="alert" className="v-error">
          {error || m?.error || msg}
        </div>
      )}
    </div>
  )
}
