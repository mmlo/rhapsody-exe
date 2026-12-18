import { useState } from 'react'
import { AudioLines, RotateCcw, Undo2 } from 'lucide-react'
import { RealityManager, names, origin, budgets, broadcast } from './manager'
import { near, parts, colors, type Edits } from './score'
import { hz, instrument, pitchName } from '../engine/timeline'
import { morse, decodeUnits, keyMessage } from '../audio/protocol'
import type { RealityOptions } from '../audio/realities'
export function Hold({ m }: { m: RealityManager }) {
  return (
    <button
      className="v-hold"
      aria-pressed={m.compare >= 0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        void m.hold(true)
      }}
      onLostPointerCapture={() => void m.hold(false)}
      onPointerUp={() => void m.hold(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          if (!e.repeat) void m.hold(true)
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') void m.hold(false)
      }}
      onBlur={() => void m.hold(false)}
    >
      <AudioLines />
      {m.l('Hold for original', 'Segure para ouvir o original')}
    </button>
  )
}
export function Proof({ m }: { m: RealityManager }) {
  const p = m.proof,
    l = m.l.bind(m)
  if (!p) return null
  const id = m.compare >= 0 ? 0 : m.id
  const text = [
    l('The decoded mix plays directly.', 'A mixagem decodificada toca diretamente.'),
    m.publicDemo
      ? l('Six parts composed separately for this demo.', 'Seis partes compostas separadamente para a demo.')
      : m.hasLayers
        ? l(
            'Six estimates extracted from one stereo recording. Some sounds bleed between layers.',
            'Seis pistas estimadas de uma gravação estéreo. Pode haver vazamento entre elas.',
          )
        : l('Estimated local notes.', 'Notas estimadas do áudio local.'),
    l('Synthesizers play the estimated score.', 'Sintetizadores interpretam a partitura.'),
    l(
      'Scheduled impacts excite resonators. Remove a marble and its note disappears.',
      'Os impactos acionam ressonadores. Retire uma esfera e sua nota desaparece.',
    ),
    l(
      'Keyed tones carry Morse text and musical events.',
      'Tons pulsados transmitem texto Morse e eventos musicais.',
    ),
    l(
      'Overlapping 2,048-sample windows rebuild a mono mix from its spectrum.',
      'Janelas sobrepostas de 2.048 amostras reconstroem a mixagem mono pelo espectro.',
    ),
    l(
      'A virtual chip spends a limited number of voices on these notes.',
      'Um chip virtual distribui as notas entre poucas vozes.',
    ),
    l(
      'Each pin excites a resonating tooth at its contact time.',
      'Cada pino excita um dente no instante de contato.',
    ),
    l(
      'The mono mix drives a binary stream. A low-pass filter recovers audio.',
      'A mixagem mono vira bits. Um filtro passa-baixas recupera o áudio.',
    ),
    l(
      'Only delivered packets reach the synthesizer. All routes are local simulations.',
      'Só pacotes recebidos chegam ao sintetizador. Rotas simuladas localmente.',
    ),
  ]
  return (
    <>
      <h4>{names[id][+m.pt]}</h4>
      <p>{text[id]}</p>
      <code>{origin(id === 1 && !m.hasLayers ? 2 : id)}</code>
      <p>
        {l(
          'Live RMS · after source switches, before main volume',
          'RMS ao vivo · após as chaves e antes do volume geral',
        )}
      </p>
      {(['master', 'stems', 'synthesis', 'spectral', 'bit', 'output'] as const).map((k, i) => (
        <div key={k} className="v-meter">
          <span>
            {
              (m.pt
                ? ['Original', 'Camadas', 'Síntese', 'Espectro', 'Um bit', 'Saída final']
                : ['Original', 'Tracks', 'Synthesis', 'Spectrum', 'One bit', 'Final output'])[i]
            }
          </span>
          <meter min={0} max={0.3} value={p[k]} />
          <code>{p[k].toFixed(5)}</code>
        </div>
      ))}
      <button
        className="v-gate"
        aria-pressed={p.recordedMuted}
        onClick={() => m.muteRecorded(!p.recordedMuted)}
      >
        {p.recordedMuted
          ? l('Restore recorded paths', 'Restaurar vias gravadas')
          : l('Mute all recorded paths', 'Silenciar todas as gravações')}
      </button>
      <p>
        {p.recordedMuted && p.synthesis > 1e-5 && p.master + p.stems + p.spectral + p.bit < 1e-5
          ? l(
              'The recording is silent. Code is still playing.',
              'A gravação está em silêncio. O código continua tocando.',
            )
          : l(
              'This also mutes the spectrum and one-bit signal. Their input is the mix.',
              'Isso inclui espectro e um bit, que dependem da mixagem.',
            )}
      </p>
      <p>
        {l('Voices', 'Vozes')} {p.voices} · {l('Oscillators', 'Osciladores')} {p.oscillators} ·{' '}
        {l('Resonators', 'Ressonadores')} {p.resonators}
        <br />
        {l('Estimated output latency', 'Latência estimada de saída')} {p.latencyMs.toFixed(1)} ms
        <br />
        {m.stage.fps} FPS · {m.stage.gl ? 'WebGL2' : 'Canvas 2D'} · PCM {Math.round(p.pcmMiB)} MiB
      </p>
      {id === 3 && m.hero && (
        <p>
          {l('Rail', 'Trilho')} {m.hero.lane + 1}/17 · #{m.hero.id} · {instrument(m.hero.instrument, m.pt)} ·{' '}
          {hz(m.hero.midi).toFixed(1)} Hz · {m.hero.time.toFixed(3)} s
        </p>
      )}
      {[2, 3, 6, 7, 9].includes(id) && (
        <p>
          {l('Scheduled events', 'Eventos programados')} {m.plan.heard.length} / {m.plan.rows.length}
        </p>
      )}
      {p.instructions.map((x, i) => (
        <code className="v-instruction" key={i}>
          {x}
        </code>
      ))}
    </>
  )
}
export function Controls({ m, change }: { m: RealityManager; change: (id: number) => void }) {
  const { a, id, edits: e, proof: p } = m,
    l = m.l.bind(m),
    o = a.options
  const [packet, inspect] = useState(-1)
  const act = (label: string, fn: () => void, cls = '', active = false) => (
    <button className={cls} aria-pressed={active} onClick={fn}>
      {label}
    </button>
  )
  const slider = (
    name: string,
    value: number,
    min: number,
    max: number,
    step: number,
    fn: (v: number) => void,
    unit = '',
  ) => (
    <label>
      {name}{' '}
      <output>
        {Number(value.toFixed(3))}
        {unit}
      </output>
      <input
        aria-label={name}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={() => m.snapshot()}
        onKeyDown={(evt) => {
          if (!evt.repeat && /^(Arrow|Home|End|Page)/.test(evt.key)) m.snapshot()
        }}
        onChange={(evt) => {
          m.auto = false
          m.stopGuide()
          fn(+evt.target.value)
          m.notice = name + ' · ' + evt.target.value + unit
          m.notify()
        }}
      />
    </label>
  )
  const edit = (patch: Partial<Edits>, msg: string) => {
    m.snapshot()
    m.edit(patch, msg)
  }
  const opt = (patch: Partial<RealityOptions>, msg: string) => {
    m.snapshot()
    a.setRealityOptions(patch)
    m.notice = msg
  }
  const tune = (v: number) => m.tune(v)
  const channel = (k: string) => {
    m.snapshot()
    a.setChannel(k, { mute: !a.mix[k].mute })
    m.notice = instrument(k, m.pt) + (a.mix[k].mute ? l(' muted', ' em silêncio') : l(' back', ' de volta'))
  }
  const hero = m.hero
  const disable = () =>
    edit(
      { blocked: e.blocked === 'all' ? '' : 'all' },
      e.blocked === 'all'
        ? l('Gears running', 'Engrenagens girando')
        : l('Gear locked. All contacts stopped.', 'Engrenagem travada. Todos os contatos pararam.'),
    )
  const drop = () =>
    edit(
      { fault: (e.fault % 3) + 1, backup: false },
      l('Route withdrawn. Its notes are missing.', 'Rota retirada. Suas notas desapareceram.'),
    )
  const again = () => {
    if (id === 0) {
      m.snapshot()
      m.muteRecorded(!m.audition)
    }
    if (id === 1 && m.hasLayers) channel(parts[m.history.length % 6])
    if (id === 2 || id === 3 || id === 7 || (id === 1 && !m.hasLayers)) m.remove()
    if (id === 4) {
      m.snapshot()
      tune(a.radio.tune === 600 ? 1200 : 600)
      m.notice = l('Receiver retuned', 'Receptor ressintonizado')
    }
    if (id === 5)
      opt(
        { removeRank: o.removeRank ? 0 : 1 },
        o.removeRank
          ? l('Peak restored', 'Pico restaurado')
          : l('Strongest frequency removed', 'Frequência mais forte removida'),
      )
    if (id === 6) opt({ voices: o.voices === 1 ? 4 : 1 }, l('Changed polyphony', 'Polifonia alterada'))
    if (id === 8)
      opt(
        { bitMode: o.bitMode === 'sign' ? 'sigma' : 'sign' },
        l('Quantizer changed', 'Quantizador alterado'),
      )
    if (id === 9) drop()
  }
  const packetRow = m.plan.rows.find((n) => n.id === packet) ?? hero
  const nearRows = near(m.plan.rows, a.time, -1, 5)
  const shift = (key: string) => {
    m.snapshot()
    m.edit(
      { blocked: e.blocked === key ? '' : key },
      instrument(key, m.pt) +
        (e.blocked === key ? l(' restored', ' de volta') : l(' stopped', ' em silêncio')),
    )
  }
  return (
    <>
      <h4>{names[id][+m.pt]}</h4>
      <p>{l('What happens if we break it?', 'O que acontece se quebrarmos a máquina?')}</p>
      <div className="v-status" aria-live="polite">
        {m.notice || l('Try a change and listen.', 'Altere uma peça e ouça o resultado.')}
      </div>
      <div className="v-grid">
        {id === 0 ? (
          <>
            {act(l('Mute the recording', 'Cortar a gravação'), again, '', m.audition)}
            {act(l('Take it apart', 'Separar pistas'), () => change(1))}
          </>
        ) : (
          <Hold m={m} />
        )}
        {act(l('Break again', 'Quebrar de novo'), again, 'v-again')}
        <button disabled={!m.history.length} onClick={() => m.undo()}>
          <Undo2 />
          {l('Undo', 'Desfazer')}
        </button>
        <button
          className="v-compare"
          disabled={!m.history.length}
          aria-pressed={!!m.after}
          onClick={() => m.compareEdit()}
        >
          {m.after ? l('Hear change', 'Ouvir mudança') : l('Compare before', 'Comparar antes')}
        </button>
        <button className="v-restore" onClick={() => m.reset()}>
          <RotateCcw />
          {l('Restore', 'Restaurar')}
        </button>
      </div>
      {id === 1 && m.hasLayers && (
        <>
          <p>
            {m.publicDemo
              ? l('Original demo · six composed parts.', 'Demo autoral · seis partes compostas.')
              : l(
                  'Estimated from a single stereo recording. Artifacts are possible.',
                  'Estimativas de uma única gravação estéreo. Pode haver artefatos.',
                )}
          </p>
          {parts.map((k, i) => {
            const v = a.mix[k]
            return (
              <div className="v-channel" key={k}>
                <div>
                  <button
                    style={{ color: colors[i] }}
                    onClick={() => {
                      m.chosenLayer = k
                      m.notify()
                    }}
                  >
                    {instrument(k, m.pt)}
                  </button>
                  <meter value={a.level(k)} max={1} />
                  {act(
                    'Solo',
                    () => {
                      m.snapshot()
                      for (const name of parts)
                        a.setChannel(name, { solo: name === k && !v.solo, mute: false })
                      m.notice = instrument(k, m.pt)
                    },
                    '',
                    v.solo,
                  )}
                  {act(l('Mute', 'Cortar'), () => channel(k), '', v.mute)}
                </div>
                {m.chosenLayer === k && (
                  <>
                    {slider('Volume', v.volume, 0, 1.5, 0.01, (volume) => a.setChannel(k, { volume }))}
                    {slider(l('Stereo', 'Estéreo'), v.pan, -1, 1, 0.01, (pan) => a.setChannel(k, { pan }))}
                  </>
                )}
              </div>
            )
          })}
          {act(l('Automatic disassembly', 'Desmontagem automática'), () => {
            m.reset(false)
            a.seek(m.start + 5)
            m.entered = a.time
            void a.play()
          })}
          {act(l('Reassemble', 'Reunir as pistas'), () => m.reset())}
        </>
      )}
      {[2, 3, 7].includes(id) && (
        <>
          <div className="v-grid">
            {act(
              id === 7
                ? l('Remove pin', 'Tirar pino')
                : id === 3
                  ? l('Remove marble', 'Tirar esfera')
                  : l('Remove note', 'Tirar nota'),
              () => m.remove(),
              'v-remove',
            )}
            {act(
              l('Solo one note', 'Ouvir uma nota'),
              () => {
                const n = m.selected >= 0 ? hero : m.upcoming
                if (!n) return
                m.snapshot()
                m.focusEvent(n)
                m.edit({ solo: n.id }, '#' + n.id)
                a.seek(Math.max(0, n.time - 0.7))
                void a.play()
              },
              '',
              e.solo >= 0,
            )}
            {id === 3 && (
              <>
                {act(l('Block gear', 'Travar engrenagem'), disable, 'v-block', e.blocked === 'all')}
                {act(
                  l('Disable hammer', 'Desligar martelo'),
                  () => shift('piano'),
                  '',
                  e.blocked === 'piano',
                )}
                {act(
                  l('Follow the marble', 'Seguir a esfera'),
                  () => {
                    m.stopGuide()
                    const n =
                      m.plan.heard.find((n) => n.time > a.time + 1.7 && n.instrument === 'piano') ??
                      m.upcoming
                    m.focusEvent(n)
                    m.follow = true
                    if (n) a.seek(Math.max(0, n.time - 1.2))
                    void a.play()
                  },
                  '',
                  m.follow,
                )}
                {act(l('Free camera', 'Câmera livre'), () => {
                  m.follow = false
                  m.selected = -1
                })}
                {act(
                  l('Slow motion', 'Câmera lenta'),
                  () => {
                    m.snapshot()
                    a.setRate(a.rate === 1 ? 0.35 : 1)
                  },
                  '',
                  a.rate !== 1,
                )}
              </>
            )}
          </div>
          {id === 3 && (
            <p>
              {l(
                '17 rails lead to tunable resonators. Each strike sets the instrument and pitch shown below.',
                'Os 17 trilhos levam a ressonadores afináveis. Cada impacto define o instrumento e a altura indicados abaixo.',
              )}
            </p>
          )}
          {id === 7 && (
            <p>
              {l(
                '24 comb positions repeat across octaves. Each pin selects its octave.',
                'As 24 posições do pente se repetem entre oitavas. Cada pino seleciona sua oitava.',
              )}
            </p>
          )}
          {hero && (
            <p>
              #{hero.id} · {instrument(hero.instrument, m.pt)} · {pitchName(hero.midi)} ·{' '}
              {hz(hero.midi).toFixed(1)} Hz
              <br />
              {hero.time.toFixed(3)} s · {l('Velocity', 'Intensidade')} {hero.velocity}/127 ·{' '}
              {hero.disabled ? l('Removed', 'Removido') : Math.max(0, hero.time - a.time).toFixed(2) + ' s'}
              <br />
              {l('Lane', 'Pista')} {hero.lane + 1} ·{' '}
              {l('Tuning follows the note at each strike.', 'A afinação segue a nota a cada impacto.')}
            </p>
          )}
          <label>
            {l('Choose an event', 'Escolher evento')}
            <select
              value={m.selected}
              onChange={(event) => {
                m.stopGuide()
                if (+event.target.value < 0) m.selected = -1
                else m.focusEvent(m.plan.rows.find((n) => n.id === +event.target.value))
              }}
            >
              <option value="-1">Auto</option>
              {[...new Set([...(m.selected >= 0 && hero ? [hero] : []), ...nearRows])]
                .slice(0, 48)
                .map((n) => (
                  <option value={n.id} key={n.id}>
                    #{n.id} · {pitchName(n.midi)} · {n.time.toFixed(2)}s
                  </option>
                ))}
            </select>
          </label>
          {id !== 7 && (
            <label>
              {l('Solo instrument', 'Isolar instrumento')}
              <select
                value={e.isolate}
                onChange={(ev) => edit({ isolate: ev.target.value }, instrument(ev.target.value, m.pt))}
              >
                <option value="">{l('All', 'Todos')}</option>
                {parts.map((k) => (
                  <option value={k} key={k}>
                    {instrument(k, m.pt)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {id === 2 && (
            <div className="v-grid">
              {parts.map((k) => (
                <button key={k} aria-pressed={e.blocked === k} onClick={() => shift(k)}>
                  {l('Cut ', 'Cortar ') + instrument(k, m.pt)}
                </button>
              ))}
            </div>
          )}
          {id === 7 && (
            <>
              {act(l('Wind the key', 'Dar corda'), () => {
                m.snapshot()
                a.setRate(Math.min(2, a.rate + 0.25))
                void a.play()
              })}
              {slider(
                l('Cylinder speed', 'Velocidade do cilindro'),
                a.rate,
                0.25,
                2,
                0.05,
                (v) => a.setRate(v),
                '×',
              )}
              {slider(l('Tooth', 'Dente'), e.tooth + 1, 1, 24, 1, (v) => m.edit({ tooth: v - 1 }))}
              {act(
                l('Mute tooth', 'Silenciar dente'),
                () =>
                  edit(
                    { muteTooth: e.muteTooth === e.tooth ? -1 : e.tooth },
                    l('Comb changed', 'Pente alterado'),
                  ),
                '',
                e.muteTooth === e.tooth,
              )}
              {act(l('Add pin in 1 s', 'Adicionar pino em 1 s'), () => {
                const time = Math.min(a.duration - 0.1, a.time + 1)
                edit(
                  {
                    pins: [
                      ...e.pins.slice(-31),
                      {
                        midi: 48 + e.tooth,
                        velocity: 110,
                        time,
                        duration: 1.2,
                        bend: [],
                        register: 0,
                        instrument: 'piano',
                      },
                    ],
                  },
                  l('New pin at ', 'Novo pino em ') + time.toFixed(2) + ' s',
                )
              })}
              {act(
                l('Inspect pin', 'Ampliar pino'),
                () => {
                  m.follow = !m.follow
                },
                '',
                m.follow,
              )}
            </>
          )}
          {id !== 2 &&
            slider(
              id === 7 ? l('Retune tooth', 'Afinar dente') : l('Retune strings', 'Afinar cordas'),
              e.detune,
              -12,
              12,
              1,
              (v) => m.edit({ detune: v }),
              ' st',
            )}
        </>
      )}
      {id === 4 && (
        <>
          <p>
            {l(
              'Tune to 600 Hz. Morse text uses a beacon. The music uses separate pulsed carriers.',
              'Sintonize em 600 Hz. O texto usa Morse. A música usa portadoras pulsadas próprias.',
            )}
          </p>
          {slider(l('Tuning', 'Sintonia'), a.radio.tune, 250, 1200, 1, tune, ' Hz')}
          <div className="v-grid">
            {act(l('Auto tune', 'Sintonia automática'), () => {
              m.auto = true
              m.entered = a.time
              m.lastAuto = -1
            })}
            {act(l('Lose signal', 'Perder sinal'), () => {
              m.snapshot()
              tune(1200)
              a.setRadio({ noise: 0.9 })
              m.notice = l('Carrier lost in static', 'Sinal perdido no ruído')
            })}
            {(['morse', 'pulse', 'hybrid'] as const).map((k, i) => (
              <button
                key={k}
                aria-pressed={m.radioMode === k}
                onClick={() => {
                  m.snapshot()
                  void m.radio(k)
                }}
              >
                {(m.pt ? ['Morse', 'Melodia', 'Híbrido'] : ['Morse', 'Melody', 'Hybrid'])[i]}
              </button>
            ))}
          </div>
          {['A', 'B', 'C'].map((k) => (
            <div key={k}>
              {k}{' '}
              {act(
                'Solo',
                () => {
                  m.snapshot()
                  a.setChannel(k, { solo: !a.mix[k].solo })
                },
                '',
                a.mix[k].solo,
              )}
              {act(l('Disable', 'Desligar'), () => channel(k), '', a.mix[k].mute)}
            </div>
          ))}
          {slider(
            l('Offset', 'Desvio'),
            a.radio.offset,
            -250,
            250,
            1,
            (offset) => a.setRadio({ offset }),
            ' Hz',
          )}
          {slider(l('Pulse', 'Pulso'), a.radio.unit, 0.04, 0.2, 0.01, (unit) => a.setRadio({ unit }), ' s')}
          {slider(l('Noise', 'Ruído'), a.radio.noise, 0, 1, 0.01, (noise) => a.setRadio({ noise }))}
          {slider(l('Interference', 'Interferência'), a.radio.interference ?? 0, 0, 1, 0.01, (interference) =>
            a.setRadio({ interference }),
          )}
          {m.radioMode !== 'pulse' && (
            <>
              <code>
                {morse(broadcast)}
                <br />
                {m.received?.text || '—'}
              </code>
              <p>
                {l(
                  'Simulated receiver before the mixer · errors',
                  'Receptor simulado antes da mixagem · erros',
                )}{' '}
                {m.received?.errors} / {m.received?.bits.length}
              </p>
            </>
          )}
        </>
      )}
      {id === 5 && (
        <>
          {slider(l('Components', 'Componentes'), m.count, 1, 1025, 1, (n) => m.setBudget(n))}
          {slider('Solo', m.solo, 0, m.count, 1, (v) => m.setBudget(m.count, v))}
          {slider(l('Remove rank', 'Excluir componente'), o.removeRank, 0, m.count, 1, (removeRank) =>
            a.setRealityOptions({ removeRank }),
          )}
          {slider(
            l('Phase', 'Fase'),
            o.phase,
            -3.14,
            3.14,
            0.01,
            (phase) => a.setRealityOptions({ phase }),
            ' rad',
          )}
          {slider(
            l('Low limit', 'Limite inferior'),
            a.band.low,
            0,
            a.buffer.sampleRate / 2,
            1,
            (low) => a.setBand({ low }),
            ' Hz',
          )}
          {slider(
            l('High limit', 'Limite superior'),
            a.band.high,
            0,
            a.buffer.sampleRate / 2,
            1,
            (high) => a.setBand({ high }),
            ' Hz',
          )}
          <p>
            {l(
              'Zero disables solo or removal. Ranked by power in each window.',
              'Zero desativa solo ou remoção. Ordem por potência em cada janela.',
            )}
          </p>
          {a
            .components(a.time, m.count)
            .slice(0, 6)
            .map((v, i) => (
              <button
                key={i}
                onClick={() => {
                  m.snapshot()
                  m.setBudget(m.count, i + 1)
                }}
              >
                #{i + 1} · {v.frequency.toFixed(1)} Hz
              </button>
            ))}
        </>
      )}
      {id === 6 && (
        <>
          <div className="v-grid">
            {(['psg', 'chip', 'fm', 'expanded'] as const).map((profile, i) => (
              <button
                key={profile}
                aria-pressed={profile === o.profile}
                onClick={() =>
                  opt(
                    {
                      profile,
                      voices: [3, 4, 6, 16][i],
                      wave: (['square', 'pulse', 'fm', 'triangle'] as const)[i],
                    },
                    profile,
                  )
                }
              >
                {['PSG', '8 bit', 'FM', '16 ' + l('voices', 'vozes')][i]}
              </button>
            ))}
          </div>
          <label>
            {l('Oscillator', 'Oscilador')}
            <select
              value={o.wave}
              onChange={(e) => opt({ wave: e.target.value as RealityOptions['wave'] }, e.target.value)}
            >
              {['square', 'pulse', 'triangle', 'saw', 'fm'].map((v, i) => (
                <option value={v} key={v}>
                  {ptName(m, v, i)}
                </option>
              ))}
            </select>
          </label>
          {slider(
            l('Voices', 'Vozes'),
            o.voices,
            1,
            { psg: 3, chip: 4, fm: 6, expanded: 16 }[o.profile],
            1,
            (voices) => a.setRealityOptions({ voices }),
          )}
          {slider(l('Duty cycle', 'Ciclo ativo'), o.duty, 0.05, 0.95, 0.01, (duty) =>
            a.setRealityOptions({ duty }),
          )}
          {slider('Clock', o.clock, 0.5, 2, 0.05, (clock) => a.setRealityOptions({ clock }), '×')}
          {slider(l('Decay', 'Decaimento'), o.decay, 0.1, 3, 0.1, (decay) => a.setRealityOptions({ decay }))}
          {slider('Bits', o.depth, 2, 12, 1, (depth) => a.setRealityOptions({ depth }))}
          {act(l('Noise channel', 'Canal de ruído'), () => opt({ noise: !o.noise }, 'PSG'), '', o.noise)}
          {p?.instructions.map((v, i) => (
            <code className="v-instruction" key={i}>
              {v}
            </code>
          ))}
        </>
      )}
      {id === 8 && (
        <>
          <div className="v-grid">
            {(['sign', 'pdm', 'sigma', 'filtered'] as const).map((bitMode, i) => (
              <button
                key={bitMode}
                aria-pressed={o.bitMode === bitMode}
                onClick={() => opt({ bitMode }, l('Binary stream changed', 'Fluxo binário alterado'))}
              >
                {[l('Sign', 'Sinal'), 'PDM', 'ΣΔ', l('Reconstructed', 'Reconstruído')][i]}
              </button>
            ))}
          </div>
          {slider(
            l('Oversampling', 'Sobreamostragem'),
            o.oversample,
            1,
            32,
            1,
            (oversample) => a.setRealityOptions({ oversample }),
            '×',
          )}
          {slider(
            l('Reconstruction filter', 'Filtro de reconstrução'),
            o.cutoff,
            300,
            16000,
            100,
            (cutoff) => a.setRealityOptions({ cutoff }),
            ' Hz',
          )}
          {slider(l('Noise shaping', 'Modelagem do ruído'), o.shape, 0, 1, 0.01, (shape) =>
            a.setRealityOptions({ shape }),
          )}
          {act(l('Magnify bits', 'Ampliar bits'), () => {
            m.bitScale = 3 - m.bitScale
          })}
          {p && (
            <p>
              {p.processedRate} bit/s · {l('Mean', 'Média')} {(2 * p.density - 1).toFixed(3)}
              <br />
              {l('Reconstruction', 'Reconstrução')} {p.reconstruction.toFixed(4)} · {l('Error', 'Erro')}{' '}
              {p.error.toFixed(4)}
              <br />
              {l(
                'Bars show the error spectrum. A low-pass filter protects the output in every mode.',
                'As barras mostram o espectro do erro. A saída sempre passa por um filtro passa-baixas.',
              )}
            </p>
          )}
        </>
      )}
      {id === 9 && (
        <>
          <p>
            BGP RHAPSODY ·{' '}
            {l('Local simulation, no external traffic.', 'Simulação local sem tráfego externo.')}
          </p>
          <div className="v-grid">
            {[
              l('Disconnect Europe', 'Desligar Europa'),
              l('Cut cable', 'Cortar cabo'),
              l('Disable router', 'Desligar roteador'),
            ].map((text, i) => (
              <button
                key={i}
                aria-pressed={e.fault === i + 1}
                onClick={() => edit({ fault: i + 1, backup: false }, text)}
              >
                {text}
              </button>
            ))}
            {act(
              l('Redundancy', 'Redundância'),
              () => edit({ backup: !e.backup }, l('Route updated', 'Rota atualizada')),
              '',
              e.backup,
            )}
          </div>
          {slider(l('Loss', 'Perda'), e.loss, 0, 100, 1, (loss) => m.edit({ loss }), '%')}
          {slider(l('Latency', 'Latência'), e.latency, 0, 350, 1, (latency) => m.edit({ latency }), ' ms')}
          {slider('Jitter', e.jitter, 0, 200, 1, (jitter) => m.edit({ jitter }), ' ms')}
          {slider('Buffer', e.buffer, 0, 250, 1, (buffer) => m.edit({ buffer }), ' ms')}
          {slider('TTL', e.ttl, 1, 10, 1, (ttl) => m.edit({ ttl }))}
          <p>
            {m.plan.dropped} / {m.plan.rows.length} {l('dropped', 'perdidos')} · {m.plan.reordered}{' '}
            {l('reordered', 'reordenados')}
          </p>
          <label>
            {l('Inspect packet', 'Examinar pacote')}
            <select value={packet} onChange={(ev) => inspect(+ev.target.value)}>
              <option value={-1}>Auto</option>
              {nearRows.slice(0, 24).map((n) => (
                <option key={n.id} value={n.id}>
                  #{n.id} · {instrument(n.instrument, m.pt)}
                </option>
              ))}
            </select>
          </label>
          {packetRow && (
            <code>
              #{packetRow.id} AS{64512 + packetRow.route} → IX{packetRow.path} → AS64524
              <br />
              TTL {packetRow.ttl} · {(packetRow.delay * 1000).toFixed(1)} ms · {l('Queue', 'Fila')}{' '}
              {(packetRow.queue * 1000).toFixed(1)} ms
              <br />
              {packetRow.lost
                ? l('Dropped', 'Perdido')
                : packetRow.alternate
                  ? l('Backup route', 'Rota alternativa')
                  : l('Delivered', 'Entregue')}
            </code>
          )}
        </>
      )}
    </>
  )
}
function ptName(m: RealityManager, v: string, i: number) {
  return m.pt ? ['Quadrada', 'Pulso', 'Triangular', 'Serra', 'FM'][i] : v
}
