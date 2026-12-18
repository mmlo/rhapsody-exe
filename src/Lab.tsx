import { useMemo, useReducer, useState } from 'react'
import type { Transport } from './audio/transport'
import { beacon, morse, receiveFrame } from './audio/protocol'
import { SIZE } from './audio/fft'

type Props = {
  a: Transport
  pt: boolean
  count: number
  solo: number
  setCount: (n: number) => void
  setSolo: (n: number) => void
  radio: boolean
}
export function Lab({ a, pt, count, solo, setCount, setSolo, radio }: Props) {
  const l = (en: string, br: string) => (pt ? br : en)
  const [, refresh] = useReducer((x) => x + 1, 0)
  const [draft, setDraft] = useState('')
  const rx = useMemo(
    () => (radio && a.mode !== 'pulse' ? receiveFrame(a.radio) : null),
    [radio, a.radio, a.mode],
  )
  const slider = (
    label: string,
    v: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void,
  ) => (
    <label className="range">
      <span>
        {label}
        <output>{+v.toFixed(5)}</output>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={v}
        onChange={(e) => {
          onChange(+e.target.value)
          refresh()
        }}
      />
    </label>
  )
  const zoom = slider(
    l('Time magnification ×', 'Ampliação temporal ×'),
    a.timeZoom,
    1,
    32,
    1,
    (v) => (a.timeZoom = v),
  )
  if (radio)
    return (
      <>
        {slider(l('Interference', 'Interferência'), a.radio.interference ?? 0, 0, 1, 0.01, (interference) =>
          a.setRadio({ interference }),
        )}
        {zoom}
        {rx && (
          <>
            <div className="mono" style={{ overflowWrap: 'anywhere' }}>
              {l('A · Frame demodulation', 'A · Demodulação do quadro')}
              <br />
              <output>{rx.text || l('Signal lost', 'Sinal perdido')}</output>
              <br />
              {rx.errors}/{rx.bits.length} {l('unit errors', 'erros de unidade')} · {l('Peak', 'Pico')}{' '}
              {rx.peak.toFixed(3)}
            </div>
            <label className="range">
              {l('Your message', 'Sua mensagem')} · A–Z / 0–9
              <input
                value={draft}
                maxLength={40}
                placeholder="CQ"
                onChange={(e) => setDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, ''))}
                style={{
                  display: 'block',
                  width: '100%',
                  color: '#fdc',
                  background: '#10161a',
                  border: '1px solid #556',
                  padding: 10,
                }}
              />
            </label>
            <button
              disabled={!draft.trim()}
              onClick={() => {
                a.setRadio({ text: draft.trim() })
                refresh()
              }}
            >
              {l('Transmit', 'Transmitir')}
            </button>
            <button
              onClick={() => {
                a.setRadio({ text: beacon })
                setDraft('')
                refresh()
              }}
            >
              {l('Beacon', 'Baliza')}
            </button>
            <p className="mono" style={{ overflowWrap: 'anywhere' }}>
              {morse(a.radio.text ?? beacon)}
            </p>
          </>
        )}
      </>
    )
  const t = a.time
  const components = a.components(t, count)
  const rank = solo || Math.min(a.inspected, components.length)
  const v = components[rank - 1]
  const { error } = a.trace(t, count, solo)
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap' }}>
        {[1, 4, 16, 64, 256, 1024, 1025].map((n) => (
          <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>
            {n}
          </button>
        ))}
      </div>
      <p className="mono">
        FFT {SIZE} · Δf {(a.buffer.sampleRate / SIZE).toFixed(2)} Hz
        <br />
        {l('Error', 'Erro')} RMS {error.toFixed(7)} · {components.length}/{count} {l('bins', 'bins')}
      </p>
      {slider(l('Minimum Hz', 'Mínimo Hz'), a.band.low, 0, a.band.high, 1, (low) => a.setBand({ low }))}
      {slider(l('Maximum Hz', 'Máximo Hz'), a.band.high, a.band.low, a.buffer.sampleRate / 2, 1, (high) =>
        a.setBand({ high }),
      )}
      {slider(l('Magnitude floor', 'Amplitude mínima'), a.band.threshold, 0, 0.25, 0.0001, (threshold) =>
        a.setBand({ threshold }),
      )}
      {zoom}
      <button
        onClick={() => {
          a.setBand({ low: 0, high: a.buffer.sampleRate / 2, threshold: 0 })
          a.timeZoom = 1
          setSolo(0)
          refresh()
        }}
      >
        {l('Reset filters', 'Limpar filtros')}
      </button>
      {v && (
        <>
          {slider(l('Inspect rank', 'Inspecionar posição'), rank, 1, components.length, 1, (value) => {
            a.inspected = value
            if (solo) setSolo(value)
          })}
          <p className="mono">
            {v.frequency.toFixed(2)} Hz · A {v.amplitude.toFixed(5)}
            <br />φ {v.phase.toFixed(4)} rad · A cos φ {(v.amplitude * Math.cos(v.phase)).toFixed(5)}
            <br />
            {l('PCM contribution', 'Contribuição PCM')} {v.contribution.toFixed(6)}
          </p>
          <button aria-pressed={!!solo} onClick={() => setSolo(solo ? 0 : rank)}>
            {solo ? l('Hear all', 'Ouvir todos') : l('Isolate', 'Isolar')} #{rank}
          </button>
        </>
      )}
      <p className="mono">Hz · {l('Amplitude · Phase (rad)', 'Amplitude · Fase (rad)')}</p>
      <pre>
        {components
          .slice(0, 64)
          .map(
            (v) =>
              v.frequency.toFixed(1).padStart(8) +
              '   ' +
              v.amplitude.toFixed(4) +
              '   ' +
              v.phase.toFixed(3),
          )
          .join('\n')}
      </pre>
    </>
  )
}
