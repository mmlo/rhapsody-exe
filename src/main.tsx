import {Snowflake as Freeze,Piano} from 'lucide-react'
import {choreography} from './scenes/worldEvents'
import {Inspect} from './Inspect'
import {Lab} from './Lab'
import {query,hz,pitchName,instrument,instruments,sectionName,midi} from './engine/timeline'
import {presets,worlds} from './engine/options'
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState, useReducer, useMemo } from 'react'
import {
  Globe,
  Maximize,
  Headphones,
  Play,
  Compass,
  SlidersHorizontal,
  CircleHelp,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Radio,
  Share2,
  AudioLines,
  FlaskConical,
  Code2,
  X,
  Orbit,
  Repeat,
  Check,
  FileAudio,
  Minimize,
  ChevronRight,
  ArrowLeft,
  Waves,
} from 'lucide-react'
import { overture } from './engine/overture'
import '@fontsource/space-grotesk/latin-400.css'
import '@fontsource/space-grotesk/latin-500.css'
import '@fontsource/space-grotesk/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import {Experience} from './v5/Experience'
function Logo() {
  return (
    <svg width="58" height="46" viewBox="0 0 58 46" aria-hidden="true">
      {[5, 11, 21, 33, 23, 13, 24, 41, 30, 16, 8, 4].map((v, i) => (
        <path
          key={i}
          d={`M${2 + i * 4.7} ${23 - v / 2}v${v}`}
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}
import { Transport, type Mode } from './audio/transport'
import { prepare } from './engine/load'
import { Stage } from './engine/stage'
import { bounds, defaults, readOptions, link, chapterAt, type Key } from './engine/options'
import type { Score } from './types'
import { Scope } from './Scope'
import { diskShader, galaxyShader } from './scenes/cosmos'
import spectrumCode from './audio/fft.ts?raw'
import machineCode from './scenes/musicMachine.ts?raw'
const a = new Transport()
const initialTime = Number(new URLSearchParams(location.search).get('t')) || 0
const fmt = (n: number) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
const initialScene=worlds.indexOf(new URLSearchParams(location.search).get('scene')||'')
const titles = [
  'The birth of sound',
  'The mathematics of music',
  'The impossible music machine',
  'The invisible choir',
  'The electric universe',
  'The collapse',
  'Return to zero',
  'Break the universe',
]
const titulos = [
  'O nascimento do som',
  'A matemática da música',
  'A máquina musical impossível',
  'O coro invisível',
  'O universo elétrico',
  'O colapso',
  'Retorno ao zero',
  'Quebre o universo',
]
const desc = [
  'Samples light up a filament that vibrates with the recording.',
  'Rotating vectors add up to a waveform. Each radius represents the amplitude of a frequency.',
  'A brass and steel orchestra strikes its keys in time with detected attacks.',
  'Pitched voices illuminate arches along a vaulted nave.',
  'Bass expands a spiral galaxy. Attacks send waves through its arms.',
  'A glowing disk bends around a dark gravitational shadow.',
  'The last impact draws the light into a solitary zero.',
  'Change the laws of motion and share your own universe.',
]
const descricoes = [
  'As amostras acendem um filamento que vibra com a gravação.',
  'Vetores giram e se somam em uma onda. Cada raio representa a amplitude de uma frequência.',
  'Uma orquestra de latão e aço toca as teclas conforme os ataques detectados.',
  'As vozes iluminam arcos ao longo de uma nave abobadada.',
  'Os graves expandem uma galáxia espiral. Os ataques criam ondas em seus braços.',
  'Um disco luminoso se curva em torno de uma sombra gravitacional.',
  'O último impacto concentra a luz em um único zero.',
  'Mude as leis do movimento e compartilhe seu universo.',
]
const labels = [
  'Gravity',
  'Entropy',
  'Particle count',
  'Turbulence',
  'Time scale',
  'Expansion',
  'Harmonic response',
  'Temperature',
  'Physics strength','Mechanical speed','Energy propagation',
  'Audio sensitivity',
  'Camera movement',
  'Visual detail',
  'Seed',
  'Apparent mass',
  'Spin',
  'Disk light',
  'Distortion',
  'Distance',
]
const nomes = [
  'Gravidade',
  'Entropia',
  'Partículas',
  'Turbulência',
  'Escala temporal',
  'Expansão',
  'Resposta harmônica',
  'Temperatura',
  'Força física','Velocidade mecânica','Propagação de energia',
  'Sensibilidade',
  'Movimento da câmera',
  'Detalhe visual',
  'Semente',
  'Massa aparente',
  'Rotação',
  'Luz do disco',
  'Distorção',
  'Distância',
]
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
type Panel =
  | 'studio'|'freeze'|'zoom'
  | 'explore'
  | 'about'
  | 'settings'
  | 'engineering'
  | 'mixer'
  | 'radio'
  | 'sandbox'
  | 'camera'
  | 'share'
  | 'fourier'
  | 'playback'
  | ''
const radioModes: Mode[] = ['morse', 'pulse', 'hybrid']
function App() {
  const [classic,classicMode]=useState(()=>initialScene>=0||new URLSearchParams(location.search).has('cinema'))
  const ref = useRef<HTMLCanvasElement>(null),
    gl = useRef<HTMLCanvasElement>(null),
    hud = useRef<HTMLCanvasElement>(null),
    dialog = useRef<HTMLDialogElement>(null)
  const [pt, lang] = useState(() => {
      try {
        return localStorage.lang ? localStorage.lang === 'pt' : navigator.language.startsWith('pt')
      } catch {
        return false
      }
    }),
    [score, setScore] = useState<Score>(),
    [local, fileName] = useState(''),
    [progress, load] = useState(0)
  const [error, fail] = useState(''),
    [panel, set] = useState<Panel>(''),
    [live, enter] = useState(false),
    [idle, hide] = useState(false),
    [busy, wait] = useState(false),
    [copied, copy] = useState(false)
  const [params, update] = useState(() => ({
    studio:initialScene===7,focus:'auto',register:-1,target:'',
    quality: -1,
    reduced: matchMedia('(prefers-reduced-motion:reduce)').matches,
    opts: readOptions(location.search),
    count: 12,
    solo: 0,
    spatial: false,
  }))
  const [, render] = useReducer((x) => x + 1, 0)
  const scene = useRef<Stage | null>(null),
    activity = useRef(0)
  const l = (en: string, br: string) => (pt ? br : en)
  const names = pt ? titulos : titles,
    descriptions = pt ? descricoes : desc
  const t = a.time,
    ch = score ? chapterAt(t, score.starts) : 0,
    done = live && !!score && t >= a.duration,
    stage = scene.current
  const pos = Math.min((score?.rms.length || 1) - 1, Math.floor(t * (score?.fps || 0)))
  const [share, setShare] = useState('')
  const choose = (p: Panel) => {
    if (p === 'share')
      setShare((location.protocol==='file:'?'':location.origin + location.pathname) + link(params.opts, local || done ? 0 : a.time)+'&scene='+worlds[params.studio?7:done||local?0:ch])
    if(p==='zoom'||p==='freeze'){a.pause();enter(true)}

    set(p)
    copy(false)
    activity.current = performance.now()
    hide(false)
  }
  const reload = async (file?: File) => {
    a.pause()
    fail('')
    choose('')
    update(v=>({...v,studio:!file&&initialScene===7,focus:'auto',register:-1,target:''}))
    enter(false)
    try {
      const s = await prepare(a, load, file)
      setScore(s)
      fileName(file?.name || '')
      if (!file && initialTime > 0 && initialTime < a.duration && (initialScene<0||initialScene===7||chapterAt(initialTime,s.starts)===initialScene)) a.seek(initialTime)
      else if(!file&&initialScene>=0&&initialScene<7)a.seek(s.starts[initialScene])
    } catch (e) {
      load(100)
      fail(
        l('Cannot read audio. Try another file.', 'Não foi possível ler o áudio. Tente outro arquivo.') +
          ' ' +
          String(e),
      )
    }
  }
  useEffect(() => {
    void reload()
  }, [])
  useEffect(() => {
    document.documentElement.lang = pt ? 'pt-BR' : 'en'
    try {
      localStorage.lang = pt ? 'pt' : 'en'
    } catch {
      /* storage disabled */
    }
  }, [pt])
  useEffect(() => {
    if (!live && ref.current) return overture(ref.current, params.reduced)
  }, [live, params.reduced,classic])
  useEffect(() => {
    if (!live || !score) return
    const s = new Stage(gl.current!, hud.current!, a, score)
    scene.current = s
    Object.assign(s, params)
    if (import.meta.env.DEV) Object.assign(window, { lab: { a, s } })
    const id = setInterval(() => {
      render()
      hide(a.playing && performance.now() - activity.current > 4200)
    }, 110)
    return () => {
      clearInterval(id)
      s.dispose()
      scene.current = null
    }
  }, [live, score])
  useEffect(() => {
    if (scene.current) Object.assign(scene.current, params)
  }, [params])
  const inspecting=live&&['studio','camera','fourier','sandbox','engineering','mixer','radio','freeze','zoom'].includes(panel)
  useEffect(() => {
    const d = dialog.current
    if(!d)return
    if (panel) {
      if(d.open)d.close()
      if(inspecting){d.show();d.querySelector('button')?.focus({preventScroll:true})}
      else d.showModal()
      d.scrollTop = 0
    } else d.close()
  }, [panel,inspecting,classic])
  const play = () => {
    if (!score || progress !== 100) return
    enter(true)
    choose('')
    void a.play().catch((e) => fail(String(e)))
  }
  const toggle = () => {
    if (a.playing) a.pause()
    else play()
    render()
  }
  const jump = (i: number) => {
    if (!score || progress !== 100) return
    a.setLoop(null)
    update(p=>({...p,studio:false,target:''}))
    a.seek(score.starts[i])
    stage?.reset()
    play()
  }
  const change = async (mode: Mode) => {
    wait(true)
    try {
      await a.setMode(mode)
    } catch (e) {
      fail(String(e))
    } finally {
      wait(false)
    }
  }
  const full = () => {
    void (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    ).catch((e) => fail(String(e)))
  }
  const mute = () => {
    a.setMuted(!a.muted)
    render()
  }
  const reset = () => {
    stage?.reset()
    update(v=>({...v,target:'',focus:'auto'}))
    render()
  }
  const awake = () => {
    activity.current = performance.now()
    if (idle) hide(false)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if(!classic)return
      awake()
      if (e.key === 'F1') {
        e.preventDefault()
        if (score) choose(panel === 'engineering' ? '' : 'engineering')
        return
      }
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !panel) {
        e.preventDefault()
        toggle()
      }
      if(e.key==='Escape' && inspecting){choose('');return}
      if(e.key==='z'&&live&&!panel) choose('freeze')
      if (e.key === 'Escape' && !panel && live && !document.fullscreenElement) {
        a.pause()
        a.setLoop(null);void change('master');update(v=>({...v,studio:false,target:''}));enter(false)
      }
      if (e.key === 'm') mute()
      if (e.key === 'f' && document.fullscreenEnabled) full()
      if (e.key === 'r') reset()
      if (e.key === 'e') choose(panel === 'explore' ? '' : 'explore')
      if (live && !panel && e.key === 'ArrowRight') a.seek(a.time + 5)
      if (live && !panel && e.key === 'ArrowLeft') a.seek(a.time - 5)
    }
    window.addEventListener('keydown', key)
    window.addEventListener('pointermove', awake)
    window.addEventListener('pointerdown', awake)
    document.addEventListener('fullscreenchange', render)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointermove', awake)
      window.removeEventListener('pointerdown', awake)
      document.removeEventListener('fullscreenchange', render)
    }
  })
  const title: Record<Panel, string> = {
    '': '',
    studio:'Studio',freeze:l('Freeze the Song','Congelar a música'),zoom:l('Infinite Zoom','Zoom infinito'),
    explore: l('Explore', 'Explorar'),
    about: l('How it works', 'Como funciona'),
    settings: l('Settings', 'Configurações'),
    engineering: l('Engineering', 'Engenharia'),
    mixer: 'Mixer',
    radio: l('Transmission 1975', 'Transmissão 1975'),
    sandbox: names[7],
    camera: l('Camera', 'Câmera'),
    share: l('Share', 'Compartilhar'),
    fourier: 'Fourier Lab',
    playback: l('Playback', 'Reprodução'),
  }
  const icon = (name: string, child: React.ReactNode, click: () => void, active = false) => (
    <button title={name} aria-label={name} className={active ? 'on' : ''} onClick={click}>
      {child}
    </button>
  )
  const action = (p: Panel, child: React.ReactNode) => icon(title[p], child, () => choose(p))
  const fullscreen =
    document.fullscreenEnabled &&
    icon(l('Fullscreen', 'Tela cheia'), document.fullscreenElement ? <Minimize /> : <Maximize />, full)
  const language = (
    <button onClick={() => lang(!pt)} title={pt ? 'English' : 'Português'}>
      <Globe />
      {pt ? 'PT' : 'EN'}
    </button>
  )
  const range = (
    name: string,
    v: number,
    min: number,
    max: number,
    step: number,
    fn: (v: number) => void,
  ) => (
    <label className="range" key={name}>
      <span>
        {name} <output>{+v.toFixed(3)}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={v}
        onChange={(e) => {
          fn(+e.target.value)
          render()
        }}
      />
    </label>
  )
  const volume = (
    <input
      type="range"
      aria-label="Volume"
      min="0"
      max="1"
      step=".01"
      value={a.volume}
      onChange={(e) => {
        a.setVolume(+e.target.value)
        if (a.muted) a.setMuted(false)
        render()
      }}
    />
  )
  const modes = (list: Mode[], names: string[]) => (
    <div className="tabs">
      {list.map((m, i) => (
        <button disabled={busy} key={m} aria-pressed={a.mode === m} onClick={() => change(m)}>
          {names[i]}
        </button>
      ))}
    </div>
  )
  const strips = (keys: string[]) =>
    keys.map((k) => {
      const c = a.mix[k],
        name = pt
          ? (
              {
                vocals: 'Vozes',
                piano: 'Piano',
                bass: 'Baixo',
                guitar: 'Guitarra',
                drums: 'Bateria',
                other: 'Outros',
              } as Record<string, string>
            )[k] || k
          : k
      return (
        <div className="channel" key={k}>
          <div className="spread">
            <strong>{name}</strong>
            <meter aria-label={name+' '+l('post-gain peak','pico após ganho')} min="0" max="1" value={a.level(k)}/>
            <div>
              <button aria-pressed={c.mute} onClick={() => a.setChannel(k, { mute: !c.mute })}>
                {l('Mute', 'Mudo')}
              </button>
              <button aria-pressed={c.solo} onClick={() => a.setChannel(k, { solo: !c.solo })}>
                Solo
              </button>
            </div>
          </div>
          <div className="pair">
            {range(l('Gain', 'Ganho'), c.volume, 0, 1.5, 0.01, (volume) => a.setChannel(k, { volume }))}
            {range(l('Pan', 'Posição'), c.pan, -1, 1, 0.01, (pan) => a.setChannel(k, { pan }))}
          </div>
        </div>
      )
    })
  const settings = (
    <>
      <div className="spread">
        {l('Language', 'Idioma')}
        {language}
      </div>
      <div className="spread">
        Volume {volume}
        {icon(l('Mute', 'Mudo'), a.muted ? <VolumeX /> : <Volume2 />, mute)}
      </div>
      <label className="spread">
        {l('Quality', 'Qualidade')}
        <select value={params.quality} onChange={(e) => update({ ...params, quality: +e.target.value })}>
          {(pt
            ? ['Automática', 'Baixa', 'Média', 'Alta', 'Ultra', 'Compatível']
            : ['Adaptive', 'Low', 'Medium', 'High', 'Ultra', 'Compatibility']
          ).map((v, i) => (
            <option key={v} value={i - 1}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="spread">
        {l('Reduce motion & flashes', 'Reduzir movimento e flashes')}
        <input
          type="checkbox"
          checked={params.reduced}
          onChange={(e) => update({ ...params, reduced: e.target.checked })}
        />
      </label>
      <hr />
      <p>
        {l(
          'Audio stays on this device. Local files use estimated chapters and have no separated tracks.',
          'O áudio fica neste dispositivo. Arquivos locais têm capítulos estimados e não têm faixas separadas.',
        )}
      </p>
      <label className="file">
        <FileAudio />
        {l('Open local audio', 'Abrir áudio local')}
        <input
          disabled={progress !== 100}
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void reload(f)
          }}
        />
      </label>
      {local && <button onClick={() => reload()}>{l('Restore soundtrack', 'Restaurar trilha')}</button>}
    </>
  )
  const startText = l('Start experience', 'Iniciar experiência')
  const sandbox = (i = 4) => {
    if (!score || progress !== 100) return
    update(p=>({...p,studio:false,target:''}))
    a.setLoop(null)
    if (ch !== i || done) a.seek(score.starts[i] + Math.min(1,((score.starts[i+1]??a.duration)-score.starts[i])*.15))
    a.setLoop([score.starts[i], score.starts[i + 1]??a.duration])
    enter(true)
    void a.play().catch((e) => fail(String(e)))
    choose('sandbox')
  }
  const opt = Object.keys(defaults) as Key[]
  const timeBar = (
    <input
      aria-label={l('Seek', 'Posição')}
      style={{ '--played': (100 * t) / (a.duration || 1) + '%' } as React.CSSProperties}
      type="range"
      min="0"
      max={a.duration}
      step=".01"
      value={t}
      onChange={(e) => {
        a.seek(+e.target.value)
        render()
      }}
    />
  )
  const open=(p:Panel)=>{
    if(!score||progress!==100)return
    if(!live||done||p==='fourier'){
      a.setLoop(null)
      if(done)a.seek(0)
      if(p==='fourier'&&ch!==1)a.seek(score.starts[1]+.25)
      play()
    }
    if(p==='studio'||p==='fourier'){stage?.reset();update(v=>({...v,studio:p==='studio',target:''}))}
    if(p==='radio')void change('hybrid')
    else if(p==='fourier'&&a.mode!=='master'&&a.mode!=='fourier')void change('master')
    choose(p)
  }
  const lab=<Lab a={a} pt={pt} count={params.count} solo={params.solo} radio={panel==='radio'}
    setCount={count=>{const solo=Math.min(params.solo,count);update({...params,count,solo});a.setFourier(count,solo)}}
    setSolo={solo=>{update({...params,solo});a.setFourier(params.count,solo)}}/>
  const inspectButtons=<div className="tabs"><button onClick={()=>choose('freeze')}>{title.freeze}</button><button onClick={()=>choose('zoom')}>{title.zoom}</button></div>
  const modules=<div className="modules">
    <button disabled={!score} onClick={()=>open('studio')}><Piano/>Studio</button>
    <button disabled={!score} onClick={()=>open('fourier')}><Waves/>Fourier Lab</button>
    <button disabled={!score} onClick={()=>open('radio')}><Radio/>{title.radio}</button>
  </div>
  const impacts=useMemo(()=>score?choreography(score).lead:[],[score])
  const notes=score?query(score,t):null
  const heap=(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize
  const currentFocus=params.focus.split(/[:@]/)[0]
  const voiceSelect=<label className="spread">{l('Vocal register','Registro vocal')}
    <select value={params.register} onChange={e=>{const register=+e.target.value;update({...params,register});a.setVoice('vocals',register)}}>
      {[l('All','Todos'),l('Low','Grave'),l('Lower middle','Médio grave'),l('Upper middle','Médio agudo'),l('High','Agudo')].map((v,i)=><option key={i} value={i-1}>{v}</option>)}
    </select>
  </label>
  const synth=<><div className="tabs"><button aria-pressed={a.mode==='master'} onClick={()=>change('master')}>Master</button>
    <button disabled={!score?.notes?.length||busy} aria-pressed={a.mode==='synth'} onClick={()=>change('synth')}>{l('Note synthesis','Síntese de notas')}</button></div>
    {a.mode==='synth'&&<label className="spread">{l('Listen to','Ouvir')}<select value={a.synthInstrument} onChange={e=>a.setVoice(e.target.value,e.target.value==="vocals"?params.register:-1)}>
      <option value="all">{l('All','Todos')}</option>{instruments.filter(k=>score?.notes?.some(n=>n.instrument===k)).map(k=><option key={k} value={k}>{instrument(k,pt)}</option>)}
    </select></label>}</>
  const exportNotes=(binary:boolean)=>{
    const list=score?.notes??[]
    const blob=new Blob([binary?midi(list):JSON.stringify({sections:score?.sections,notes:list})],{type:binary?'audio/midi':'application/json'})
    const el=document.createElement('a');el.href=URL.createObjectURL(blob);el.download='performance.'+(binary?'mid':'json');el.click();setTimeout(()=>URL.revokeObjectURL(el.href),5000)
  }
  const explore = (
    <>
      {modules}
      <div className="tabs"><button disabled={!score} onClick={()=>open('engineering')}>{title.engineering}</button>
      <button onClick={()=>sandbox()}>{l('Reality Engine','Motor de realidade')}</button></div>
      {names.map((n, i) => (
        <button
          className="chapter"
          key={i}
          disabled={!score || progress !== 100}
          onClick={() => (i === 7 ? sandbox() : jump(i))}
        >
          <em>{roman[i]}</em>
          <span>
            {n}
            <small>{descriptions[i]}</small>
          </span>
          {i < 7 && score ? <code>{fmt(score.starts[i])}</code> : <ChevronRight />}
        </button>
      ))}
    </>
  )
  if(!classic)return <Experience a={a} score={score} pt={pt} lang={lang} progress={progress} error={error} local={local} retry={()=>reload()} legacy={key=>{
    classicMode(true)
    if(key==='cinema'){a.seek(0);play()}
    else if(key==='settings')choose('settings')
    else if(key==='freeze'||key==='zoom')choose(key)
    else open(key as Panel)
  }}/>
  return (
    <>
      {!live ? (
        <>
          <canvas key="overture" className="layer" ref={ref} />
          <header>
            <button onClick={()=>{a.pause();choose('');classicMode(false)}}>← {l('Ten realities','Dez realidades')}</button>
            <nav>
              <button onClick={() => choose('explore')}>
                <Compass />
                {title.explore}
              </button>
              <button onClick={() => choose('about')}>
                <CircleHelp />
                {title.about}
              </button>
              <button onClick={() => choose('settings')}>
                <SlidersHorizontal />
                {title.settings}
              </button>
            </nav>
            <aside>
              {language}
              {fullscreen && <i />}
              {fullscreen}
            </aside>
          </header>
          <main>
            <div className="star">
              <b>0</b>
            </div>
            <h1>
              RHAPSODY<span>.EXE</span>
            </h1>
            <p>
              {l(
                'A song. A universe. An artificial intelligence.',
                'Uma música. Um universo. Uma inteligência artificial.',
              )}
            </p>
            <button className="cta" disabled={progress !== 100} onClick={() => (score ? play() : reload())}>
              <Play fill="currentColor" />
              {progress < 100
                ? progress<25?l('Reading audio…','Lendo áudio…'):progress<65?l('Analyzing…','Analisando…'):l('Preparing…','Preparando…')
                : score
                  ? startText
                  : l('Retry', 'Tentar novamente')}
            </button>
            {modules}
          </main>
          <footer>
            <div className="record" />
            <div className="song">
              {local || (__PRIVATE__ ? 'Bohemian Rhapsody' : 'Orbital Nocturne')}
              <small>
                {local
                  ? l('Local file', 'Arquivo local')
                  : __PRIVATE__
                    ? 'Queen · 1975'
                    : l('Original demo', 'Demo original')}
              </small>
            </div>
            <div className="headphones">
              <Headphones />
              {l('Headphones recommended', 'Recomendamos fones de ouvido')}
            </div>
          </footer>
        </>
      ) : (
        <>
          <canvas key="webgl"  className={'layer' + (panel ? ' inspecting' : '')} ref={gl} />
          <canvas
            className={'layer touch' + (panel ? ' inspecting' : '')}
            ref={hud}
            role="img"
            aria-label={descriptions[ch]}
          />
          {!done&&!params.studio&&!params.reduced&&score&&!panel&&(()=>{
            const boundary=score.starts.slice(1).find(v=>Math.abs(t-v)<1.2)
            if(!boundary)return null
            const u=(t-boundary)/1.2
            return <div className="bridge" style={{opacity:(1-Math.abs(u))**2,transform:'scale('+(.9+.45*u)+') rotate('+u*15+'deg)'}}/>
          })()}
          {!done ? (
            <div className={'controls ' + (idle && !panel ? 'idle' : '')}>
              <header>
                <button
                  onClick={() => {
                    a.pause()
                    a.setLoop(null);void change('master');update(v=>({...v,studio:false,target:''}));enter(false)
                  }}
                  aria-label={l('Home', 'Início')}
                >
                  <ArrowLeft />
                  <Logo />
                </button>
                <aside>
                  {icon(title.freeze,<Freeze/>,()=>choose('freeze'))}
                  {icon('Studio',<Piano/>,()=>open('studio'),params.studio)}
                  {action('explore', <Compass />)}
                  {action('engineering', <Code2 />)}
                  {action('settings', <SlidersHorizontal />)}
                  {fullscreen}
                </aside>
              </header>
              <section className="deck">
                <div className="spread">
                  <button className="current" onClick={() => choose('explore')}>
                    <em>{roman[ch]}</em>
                    {params.studio?'Studio · '+instrument(currentFocus,pt):names[ch]} <ChevronRight />
                  </button>
                  <div className="tools">
                    {ch === 1 && !params.studio && (
                      <button onClick={() => open('fourier')}>
                        <Waves />
                        Fourier
                      </button>
                    )}
                    {action('camera', <Orbit />)}
                    {action('mixer', <AudioLines />)}
                    {action('radio', <Radio />)}
                    {icon(title.sandbox, <FlaskConical />, () => sandbox(ch === 5 ? 5 : 4))}
                    {action('share', <Share2 />)}
                  </div>
                </div>
                <div className="track">
                  {timeBar}
                  {score?.starts.slice(1).map((v, i) => (
                    <i key={i} style={{ left: (100 * v) / a.duration + '%' }} />
                  ))}
                </div>
                <div className="bottom">
                  {icon(l('Previous chapter', 'Anterior'), <SkipBack />, () => jump(Math.max(0, ch - 1)))}
                  {icon(
                    a.playing ? l('Pause', 'Pausar') : l('Play', 'Tocar'),
                    a.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />,
                    toggle,
                  )}
                  {icon(l('Next chapter', 'Próximo'), <SkipForward />, () => jump((ch + 1) % 7))}
                  <code>
                    {fmt(t)} / {fmt(a.duration)}
                  </code>
                  <div className="push" />
                  {icon(l('Mute', 'Mudo'), a.muted ? <VolumeX /> : <Volume2 />, mute)}
                  {volume}
                  <button
                    onClick={() => choose('playback')}
                    title={title.playback}
                    aria-label={title.playback}
                  >
                    {a.rate}×
                  </button>
                  {icon(
                    l('Loop chapter', 'Repetir capítulo'),
                    <Repeat />,
                    () => {
                      a.setLoop(a.loop ? null : [score!.starts[ch], score!.starts[ch + 1] || a.duration])
                      render()
                    },
                    !!a.loop,
                  )}
                </div>
              </section>
            </div>
          ) : (
            <div className="ending">
              <h2>
                {l(
                  'Everything you just experienced was mathematics.',
                  'Tudo o que você acabou de vivenciar foi matemática.',
                )}
              </h2>
              <p className="mono">{l('Real-time graphics · Procedural worlds · Music-driven physics','Gráficos em tempo real · Mundos procedurais · Física musical')}</p>
              <button className="cta" onClick={() => {void change('master');jump(0)}}>
                <RotateCcw />
                {l('Experience again', 'Repetir experiência')}
              </button>
              <div>
                <button onClick={()=>open('studio')}>{l('Open the Studio','Abrir o Studio')}</button>
                <button onClick={() => choose('engineering')}>
                  {l('Explore the engine', 'Explorar o motor')}
                </button>
                <button onClick={() => sandbox()}>{names[7]}</button>
                <button onClick={() => choose('share')}>{title.share}</button>
              </div>
            </div>
          )}
        </>
      )}
      <dialog
        className={
          inspecting
            ? 'inspector'
            : ''
        }
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault()
          choose('')
        }}
        onClick={(e) => {
          if (
            e.target === dialog.current &&
            (e.clientX < dialog.current!.getBoundingClientRect().left ||
              e.clientY < dialog.current!.getBoundingClientRect().top)
          )
            choose('')
        }}
        aria-label={title[panel]}
      >
        <div className="spread panelTitle">
          <h2>{title[panel]}</h2>
          {icon(l('Close', 'Fechar'), <X />, () => choose(''))}
        </div>
        {panel === 'explore' && explore}
        {(panel==='freeze'||panel==='zoom')&&score&&<Inspect a={a} s={score} stage={stage??undefined} pt={pt} zoom={panel==='zoom'} resume={play} switchMode={()=>choose(panel==='zoom'?'freeze':'zoom')}/>}
        {panel==='studio'&&score&&<>
          <p className="mono">{score.notes?.length??0} {l('events','eventos')} · {sectionName(score,t,pt)} · {fmt(t)}</p>
          <div className="grid3">{['auto','all',...instruments].map(k=>
            <button key={k} disabled={instruments.includes(k)&&!score.notes?.some(n=>n.instrument===k)} aria-pressed={currentFocus===k} onClick={()=>{
              stage?.reset();update({...params,focus:k})
              const part=score.notes?.filter(n=>n.instrument===k)
              if(part?.length&&!part.some(n=>n.time<=t+2&&n.time+n.duration>t)){a.setLoop(null);a.seek((part.find(n=>n.time>=t)??part[0]).time)}
            }}>{k==='auto'?'Auto':k==='all'?l('Ensemble','Conjunto'):instrument(k,pt)}</button>)}</div>
          {instruments.includes(currentFocus)&&<label className="spread">{l('View','Vista')}<select value={params.focus} onChange={e=>update({...params,focus:e.target.value})}>
            <option value={currentFocus}>{l('Front','Frente')}</option>
            {Array.from({length:currentFocus==='piano'?4:3},(_,i)=><option value={currentFocus+'@'+(i+1)} key={i}>{l('Angle','Ângulo')} {i+1}</option>)}
            {currentFocus==='drums'&&[36,38,42,47,49,55].map(v=><option key={v} value={'drums:'+v}>MIDI {v}</option>)}
          </select></label>}
          {currentFocus==='vocals'&&voiceSelect}
          <p>{l('Estimated gestures and pitches. Drag to orbit, pinch to zoom.','Gestos e alturas estimados. Arraste para orbitar, use pinça para ampliar.')}</p>
          {stage?.stats.renderer==='Canvas 2D'?<p>{l('2D piano roll','Linha de notas 2D')}</p>:<button aria-pressed={stage?.follow} onClick={()=>{if(stage)stage.follow=!stage.follow}}>{l('Wireframe','Aramado')}</button>}
          <small>{l('Active notes · all instruments','Notas ativas · todos os instrumentos')}</small>
          <pre>{notes?.active.map(n=>instrument(n.instrument,pt)+'  '+pitchName(n.midi)+' · '+hz(n.midi).toFixed(1)+' Hz').join('\n')||'—'}</pre>
          {synth}
          <div className="tabs"><button onClick={()=>choose('mixer')}>Mixer</button><button onClick={()=>choose('playback')}>{title.playback}</button></div>
          <button className="primary" onClick={()=>{update({...params,studio:false});stage?.reset();choose('')}}>{l('Return to film','Voltar à experiência')}</button>
          {inspectButtons}
          <div className="tabs"><button onClick={()=>exportNotes(true)}>↓ MIDI</button><button onClick={()=>exportNotes(false)}>↓ JSON</button></div>
          {score.sections?.map(([at],i)=><button className="wide" key={i} onClick={()=>{a.setLoop(null);a.seek(at)}}>{fmt(at)} · {sectionName(score,at,pt)}</button>)}
        </>}
        {panel === 'about' && (
          <>
            <h3>{l("About the engine","Sobre o motor")}</h3><p>
              {l(
                'Seven movements turn a recording into light, architecture and motion. The browser draws every frame live, following the audio clock.',
                'Sete movimentos transformam uma gravação em luz, arquitetura e movimento. O navegador desenha cada quadro seguindo o relógio do áudio.',
              )}
            </p>
            <p>
              {l(
                'Drag to steer. Scroll or pinch to zoom. Explore jumps between movements. In Engineering, inspect the signal and the code drawing it.',
                'Arraste para mover a câmera. Use a roda ou a pinça para ampliar. Explore os movimentos e abra Engenharia para inspecionar o sinal e o código.',
              )}
            </p>
            <p>
              {l(
                'AI-assisted design and programming. Spectral analysis drives the visuals. The black hole is an artistic model.',
                'Design e programação com auxílio de IA. A análise espectral controla as imagens. O buraco negro é um modelo artístico.',
              )}
            </p>
            <p className="mono">
              {l('Space · Play / pause', 'Espaço · Tocar / pausar')}
              <br />
              F1 · {title.engineering}<br/>Z · {title.freeze}
              <br />E · {title.explore}
              <br />M · {l('Mute', 'Mudo')}
              <br />R · {l('Reset camera', 'Restaurar câmera')}
              <br />F · {l('Fullscreen', 'Tela cheia')}
            </p>
            <button className="primary" onClick={() => choose('explore')}>
              <Compass />
              {title.explore}
            </button>
          </>
        )}
        {panel === 'settings' && settings}
        {panel === 'playback' && (
          <>
            {range(l('Speed', 'Velocidade'), a.rate, 0.25, 2, 0.05, (v) => a.setRate(v))}
            <div className="spread">Volume {volume}</div>
            <button
              className="primary"
              onClick={() =>
                a.setLoop(a.loop ? null : [score!.starts[ch], score!.starts[ch + 1] || a.duration])
              }
            >
              <Repeat />
              {a.loop ? l('Clear loop', 'Desativar repetição') : l('Loop chapter', 'Repetir capítulo')}
            </button>
            {a.loop && (
              <>
                {range(l('Start', 'Início'), a.loop[0], 0, a.loop[1] - 0.2, 0.01, (v) =>
                  a.setLoop([v, a.loop![1]]),
                )}
                {range(l('End', 'Fim'), a.loop[1], a.loop[0] + 0.2, a.duration, 0.01, (v) =>
                  a.setLoop([a.loop![0], v]),
                )}
              </>
            )}
            <button onClick={() => jump(0)}>
              <RotateCcw />
              {l('Restart', 'Reiniciar')}
            </button>
          </>
        )}
        {panel === 'camera' && stage && (
          <>
            <p>
              {l(
                'Drag to move. Pinch or scroll to zoom.',
                'Arraste para mover. Use a pinça ou a roda para ampliar.',
              )}
            </p>
            {range('Zoom', stage.zoom, 0.5, 3, 0.05, (v) => (stage.zoom = v))}
            {range('X', stage.x, -1, 1, 0.01, (v) => (stage.x = v))}
            {range('Y', stage.y, -1, 1, 0.01, (v) => (stage.y = v))}
            {ch===3&&<>{voiceSelect}{synth}</>}
            {ch>=2&&ch<=4&&!params.studio&&stage.stats.renderer==='WebGL2'&&<div className="grid3">
            {(ch===2?['gear','hammer']:ch===3?['rose']:['particle',...instruments.slice(0,5)]).map((v,i)=><button key={v} aria-pressed={params.target===v} onClick={()=>{stage.follow=false;update({...params,target:v})}}>{instruments.includes(v)?instrument(v,pt):ch===2?[l('Gear','Engrenagem'),l('Hammer','Martelo')][i]:ch===3?l('Rose window','Rosácea'):l('Particle','Partícula')}</button>)}</div>}
            {inspectButtons}
            {(ch === 2 || ch === 3) && !params.studio && stage.stats.renderer === 'WebGL2' && (
              <label className="spread">
                {ch === 2 ? l('Follow marble', 'Seguir esfera') : l('Inside the choir', 'Dentro do coro')}
                <input
                  type="checkbox"
                  checked={stage.follow}
                  onChange={(e) => {
                    update({...params,target:''});stage.follow = e.target.checked
                    render()
                  }}
                />
              </label>
            )}
            {range(l('Speed', 'Velocidade'), a.rate, 0.25, 2, 0.05, (v) => a.setRate(v))}
            <button className="primary" onClick={reset}>
              <RotateCcw />
              {l('Automatic camera', 'Câmera automática')}
            </button>
          </>
        )}
        {panel === 'share' && (
          <>
            <p>
              {l(
                'This link includes time and simulation settings. Audio stays on your device. Localhost links work only with a running local server.',
                'O link inclui tempo e ajustes da simulação. O áudio continua no dispositivo. Links locais exigem o servidor local ativo.',
              )}
            </p>
            <textarea readOnly value={share} aria-label="URL" onClick={(e) => e.currentTarget.select()} />
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(share)
                  copy(true)
                } catch {
                  dialog.current?.querySelector('textarea')?.select()
                }
              }}
            >
              {copied ? <Check /> : <Share2 />}
              {copied ? l('Copied', 'Copiado') : l('Copy link', 'Copiar link')}
            </button>
          </>
        )}
        {panel === 'sandbox' && (
          <>
            <p className="mono">{l("Reality Engine","Motor de realidade")}</p><p>
              {l(
                'Looping the selected world. Switch off repeat in the player to resume the journey.',
                'O mundo selecionado se repete. Desative a repetição no player para continuar a viagem.',
              )}
            </p>
            <div className="tabs">
              <button aria-pressed={ch === 4} onClick={() => sandbox(4)}>
                {names[4]}
              </button>
              <button aria-pressed={ch === 5} onClick={() => sandbox(5)}>
                {names[5]}
              </button>
            </div>
            <div className="tabs">
              {[
                { ...defaults },
                {
                  ...defaults,
                  temperature: 0.06,
                  gravity: 0.2,
                  speed: -0.4,
                  spin: -0.6,
                  mass: 1.4,
                  entropy: 0.16,
                },
                {
                  ...defaults,
                  entropy: 1.25,
                  turbulence: 1.8,
                  speed: 1.8,
                  disk: 1.8,
                  temperature: 1,
                  seed: 718,
                },
              ].map((opts, i) => (
                <button key={i} onClick={() => update({ ...params, opts })}>
                  {[l('Reset', 'Restaurar'), l('Ice', 'Gelo'), l('Flare', 'Chama')][i]}
                </button>
              ))}
            </div>
            <div className="grid3">{presets.map(([en,br,i,patch])=><button key={en} onClick={()=>{
                sandbox(i);stage?.reset();update(v=>({...v,opts:{...defaults,...patch}}))
              }}>{l(en,br)}</button>)}</div>
            <p>{l('Negative time reverses visual motion only.','Tempo negativo inverte apenas o movimento visual.')}</p>
            {opt.map((k, i) => {
              const compat = stage?.stats.renderer === 'Canvas 2D'
              const keys = ch===2?(compat?'':'mechanical'):ch===6?'seed':compat
                ? ch === 4
                  ? 'count speed entropy spin seed'
                  : 'count speed entropy spin seed mass distance'
                : ch === 5
                  ? 'mass spin disk lens distance temperature speed sensitivity turbulence camera'
                  : 'gravity entropy count turbulence speed expansion harmony temperature physics sensitivity camera complexity seed propagation'
              if (
                !keys.split(' ').includes(k) ||
                (params.reduced && (k === 'speed' || k === 'camera' || (compat && k === 'spin')))
              )
                return null
              const [min, max, step] = bounds(k)
              return range((pt ? nomes : labels)[i], params.opts[k], min, max, step, (v) =>
                update({ ...params, opts: { ...params.opts, [k]: v } }),
              )
            })}
            <button className="primary" onClick={() => choose('share')}>
              <Share2 />
              {title.share}
            </button>
          </>
        )}
        {panel === 'fourier' && (
          <>
            <p>
              {l(
                'Ranked Fourier components, strongest first. Set solo to 0 to hear the full selection.',
                'Componentes de Fourier em ordem de amplitude. Use solo 0 para ouvir toda a seleção.',
              )}
            </p>
            {modes(['master', 'fourier'], ['Master', l('Resynthesis', 'Ressíntese')])}
            {range(l('Components', 'Componentes'), params.count, 1, 1025, 1, (count) => {
              const solo = Math.min(count, params.solo)
              update({ ...params, count, solo })
              a.setFourier(count, solo)
            })}
            {range('Solo', params.solo, 0, params.count, 1, (solo) => {
              update({ ...params, solo })
              a.setFourier(params.count, solo)
            })}
            <Scope a={a} />
            {inspectButtons}
            {lab}
          </>
        )}
        {(panel === 'mixer' || panel === 'radio') && score && (
          <>
            {panel === 'radio' ? (
              <>
                <p className="mono">
                  {l('UNKNOWN TRANSMISSION DETECTED', 'TRANSMISSÃO DESCONHECIDA')}
                  <br />
                  {l('SIGNAL ORIGIN', 'ORIGEM')} · 1975
                  <br />
                  {l('ATTEMPTING DECODING…', 'DECODIFICANDO…')}
                </p>
                {modes(
                  ['master', ...radioModes],
                  ['Master', 'Morse', l('Pulse', 'Pulso'), l('Hybrid', 'Híbrido')],
                )}
                <p>
                  {l(
                    'International Morse sends a beacon. Musical pulses encode the score in three carriers. Hybrid combines them.',
                    'Morse internacional transmite uma mensagem. Pulsos musicais codificam a trilha em três portadoras. Híbrido combina os dois.',
                  )}
                </p>
              </>
            ) : (
              <>
                {score.stems ? (
                  <>
                    <p>
                      {l(
                        'Six estimates separated by Demucs. Vocals include the choir. Loading all tracks needs additional memory.',
                        'Seis estimativas separadas pelo Demucs. Vozes incluem o coro. Carregar todas exige memória adicional.',
                      )}
                    </p>
                    {modes(['master', 'stems'], ['Master', l('Separated tracks', 'Faixas separadas')])}
                  </>
                ) : (
                  <>
                    <p>
                      {l(
                        'This source has no separated instruments.',
                        'Essa fonte não tem instrumentos separados.',
                      )}
                    </p>
                    {modes(['master', 'fourier'], ['Master', l('Resynthesis', 'Ressíntese')])}
                  </>
                )}
                <div className="spread">Volume {volume}</div>
              </>
            )}
            <Scope a={a} />
            {busy && <p role="status">{l('Decoding…', 'Decodificando…')}</p>}
            {panel === 'radio' && radioModes.includes(a.mode) && (
              <>
                <p className="mono">
                  {a.message}
                  <br />
                  {a.packets} {l('packets', 'pacotes')} · RMS {score.rms[pos]?.toFixed(3)}
                </p>
                {range(l('Tuning (Hz)', 'Sintonia (Hz)'), a.radio.tune, 250, 1200, 1, (tune) =>
                  a.setRadio({ tune }),
                )}
                {range(l('Frequency offset (Hz)', 'Desvio (Hz)'), a.radio.offset, -250, 250, 1, (offset) =>
                  a.setRadio({ offset }),
                )}
                {range(l('Pulse (s)', 'Pulso (s)'), a.radio.unit, 0.04, 0.2, 0.005, (unit) =>
                  a.setRadio({ unit }),
                )}
                {lab}
                {range(l('Noise', 'Ruído'), a.radio.noise, 0, 1, 0.01, (noise) => a.setRadio({ noise }))}
              </>
            )}
            {(panel === 'radio' ? radioModes.includes(a.mode) : a.mode === 'stems') && (
              <>
                <div className="spread">
                  <label>
                    HRTF{' '}
                    <input
                      type="checkbox"
                      checked={params.spatial}
                      onChange={(e) => {
                        a.setSpatial(e.target.checked)
                        update({ ...params, spatial: e.target.checked })
                      }}
                    />
                  </label>
                  <button onClick={() => a.resetMix()}>{l('Reset', 'Restaurar')}</button>
                </div>
                {strips(panel === 'radio' ? ['A', 'B', 'C'] : Object.keys(score.stems || {}))}
              </>
            )}
            {panel==='mixer'&&<>
              {synth}
              {a.mode==='stems'&&<div className="grid3">
              <button onClick={()=>Object.keys(a.mix).forEach(k=>a.setChannel(k,{solo:false}))}>{l('Clear solo','Limpar solo')}</button>
              <button onClick={()=>{a.resetMix();a.setChannel('vocals',{mute:true})}}>{l('Instrumental','Instrumental')}</button>
              <button onClick={()=>{a.resetMix();instruments.forEach((k,i)=>a.setChannel(k,{pan:[0,-.5,.5,0,-.2,.7][i]}))}}>{l('Wide','Amplo')}</button></div>}
              <button onClick={()=>open('studio')}>Studio</button>
            </>}
            {panel === 'mixer' && (
              <div className="tabs">
                <button onClick={() => choose('radio')}>
                  <Radio />
                  {title.radio}
                </button>
                <button onClick={() => open('fourier')}>
                  <Waves />
                  Fourier
                </button>
              </div>
            )}
          </>
        )}
        {panel === 'engineering' && score && (
          <>
            {inspectButtons}
            <p>
              {params.studio?'Studio':names[ch]} · {params.studio?l('MIDI gestures','Gestos MIDI'):descriptions[ch]}
              <br/>{l('Active shader','Shader ativo')} · {stage?.stats.renderer!=='WebGL2'?'—':params.studio?'Three.js':ch===5?'Disk':ch===4?'Galaxy':'Hall'}
            </p>
            <Scope a={a} />
            <pre>
              {[
                t.toFixed(3) + ' s · ' + a.context.sampleRate + ' Hz · FFT 2048',
                a.mode + ' / ' + a.context.state,
                sectionName(score,t,pt)+' · #'+pos+' / '+score.rms.length,
                l('Centroid','Centroide')+' '+(score.centroid?.[pos]?.toFixed(1)??'—')+' Hz',
                'HPSS '+(score.harmonic?.[pos]?.toFixed(3)??'—')+' / '+(score.percussive?.[pos]?.toFixed(3)??'—'),
                'Δ '+score.flux[pos]?.toFixed(3)+' · '+notes?.density+' '+l('events/s','eventos/s'),
                ...(notes?.active??[]).map(n=>instrument(n.instrument,pt)+' ≈ '+pitchName(n.midi)+' '+n.velocity+'/127'),
                'RMS rel. ' + score.rms[pos]?.toFixed(3) + l(' · Peak ',' · Pico ') + score.peak[pos]?.toFixed(3),
                'ƒ ≈ ' +
                  score.pitch[pos]?.toFixed(1) +
                  ' Hz · ' +
                  score.beats.filter((v) => v <= t).length +
                  l(' beats',' batidas'),
                ...Object.entries(score.activation || {}).map(
                  ([k, v]) => instrument(k,pt) + ' ≈ ' + (v[pos] ?? 0).toFixed(3),
                ),
                ...(stage
                  ? [
                      '\n'+l('GRAPHICS','GRÁFICOS'),
                      l('JS heap ≈ ','Memória JS ≈ ')+(heap?(heap/1048576).toFixed(1)+' MiB':'—'),
                      'WebGL2 '+(stage.stats.webgl2?'✓':'—')+' · WebGPU API '+('gpu' in navigator?'✓':'—'),
                      '×'+stage.stats.scale.toFixed(2)+' · '+stage.stats.geometries+l(' geometries · ',' geometrias · ')+stage.stats.textures+l(' textures',' texturas'),
                      stage.stats.renderer + ' · ' + stage.stats.width + ' × ' + stage.stats.height,
                      stage.stats.fps + ' fps · ' + stage.stats.ms + ' ms',
                      stage.stats.calls + l(' calls · ',' chamadas · ') + stage.stats.triangles + ' △',
                      stage.stats.particles + l(' galaxy points · seed ',' pontos · semente ') + params.opts.seed,
                      '\n'+l('SCENE DATA','DADOS DA CENA'),
                      ...Object.entries(stage.metrics).map(([k, v]) => k + ' ' + Number(v.toFixed(3))),
                    ]
                  : []),
              ].join('\n')}
            </pre>
            <p>
              {l(
                'Vector radii share one scale fitted to the chain. The traces share one peak scale. The graph spans about 28 ms divided by magnification. The disk uses analytic distortion, not a physical simulation.',
                'Os raios usam uma escala comum ajustada à cadeia. Os traços usam a mesma escala de pico. O gráfico mostra cerca de 28 ms divididos pela ampliação. O disco usa distorção analítica aproximada.',
              )}
            </p>
            <div className="tabs">
              <button onClick={() => open('fourier')}>Fourier</button>
              <button onClick={() => sandbox()}>{names[7]}</button>
            </div>
            {ch===2&&!params.studio&&<label className="spread">{l('Impacts','Impactos')}<select aria-label={l('Impacts','Impactos')} value={impacts.find(v=>v.t>=t-.001)?.t??''} onChange={e=>{a.pause();a.seek(+e.target.value)}}>
            <option value="" disabled>—</option>{impacts.map(v=><option key={v.t} value={v.t}>{v.t.toFixed(3)} s · {l('Key','Tecla')} {v.k+1}</option>)}</select></label>}
            <h3>{l('Mechanics and mathematics','Mecânica e matemática')}</h3>
            <pre>{['g × '+params.opts.gravity+' · ω × '+params.opts.spin+' · t × '+params.opts.speed,
              'x(t) = x₀ + vt + ½at²',
              ...a.components(t,4).map(v=>v.frequency.toFixed(1)+' Hz · '+v.amplitude.toFixed(4)+' ∠ '+v.phase.toFixed(3)),
              'RMSE '+a.trace(t,params.count,params.solo).error.toFixed(6)].join('\n')}</pre>
            {stage&&range('Zoom',stage.zoom,.5,3,.05,v=>stage.zoom=v)}
            <h3>{l('Live source', 'Código em uso')}</h3>
            <p>{l('The FFT supplies the vector lengths. The machine computes the marble’s position from the next impact. Galaxy moves vertices and Disk bends the sky behind the shadow.','A FFT fornece os comprimentos dos vetores. A máquina calcula a posição da esfera a partir do próximo impacto. Galaxy move os vértices e Disk curva o céu atrás da sombra.')}</p>
            {Object.entries({
              'FFT · TypeScript': spectrumCode,
              'Machine · TypeScript': machineCode,
              'Galaxy · GLSL': galaxyShader,
              'Disk · GLSL': diskShader,
            }).map(([name, code]) => (
              <details key={name}>
                <summary>{name}</summary>
                <pre>{code}</pre>
              </details>
            ))}
          </>
        )}
        {live && panel && panel !== 'share' && panel!=='freeze'&&panel!=='zoom' && (
          <div className="mini">
            {icon(
              a.playing ? l('Pause', 'Pausar') : l('Play', 'Tocar'),
              a.playing ? <Pause /> : <Play />,
              () => {
                if (a.playing) a.pause()
                else void a.play().catch((e) => fail(String(e)))
              },
            )}
            {timeBar}
            <code>{fmt(t)}</code>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
      {live&&!panel&&!idle&&<button className="v-back" onClick={()=>{a.pause();a.setLoop(null);enter(false);choose('');classicMode(false);void change('master')}}>← {l('Ten realities','Dez realidades')}</button>}
      {error && !panel && (
        <button className="error" role="alert" onClick={() => fail('')}>
          {error}
          <X />
        </button>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
