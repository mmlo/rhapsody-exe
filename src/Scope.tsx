import { useEffect, useRef } from 'react'
import type { Transport } from './audio/transport'
export function Scope({ a }: { a: Transport }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!,
      c = el.getContext('2d')!,
      an = a.analyser
    const freq = new Uint8Array(an.frequencyBinCount),
      wave = new Float32Array(an.fftSize)
    let needle = a.radio.tune
    const id = setInterval(() => {
      const radio = ['morse', 'pulse', 'hybrid'].includes(a.mode)
      const top = radio ? 1600 : 4000
      const seconds = Math.max(8, Math.floor(600 / a.timeZoom)) / a.context.sampleRate
      const length = Math.round(seconds * a.context.sampleRate)
      needle += 0.32 * (a.radio.tune - needle)

      an.getByteFrequencyData(freq)
      an.getFloatTimeDomainData(wave)
      c.drawImage(el, 0, 54, 600, 143, 0, 57, 600, 143)
      c.fillStyle = '#090f14'
      c.fillRect(0, 0, 600, 57)
      let peak = 0
      for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(wave[i]))
      const gain = 23 / Math.max(peak, 0.08)
      c.beginPath()
      for (let i = 0; i < 600; i++) {
        const v = freq[Math.floor((i * top * an.fftSize) / a.context.sampleRate / 600)] / 255
        c.fillStyle =
          'rgb(' + Math.round(230 * v ** 2) + ',' + Math.round(210 * v) + ',' + Math.round(32 + 180 * v) + ')'
        c.fillRect(i, 54, 1, 3)
        c.lineTo(i, 27 - wave[Math.floor((i * length) / 600)] * gain)
      }
      c.strokeStyle = '#f8d29c'
      c.lineWidth = 1.6
      c.stroke()
      c.font = '14px monospace'
      c.fillStyle = '#abedf7'
      c.fillText((1000 * seconds).toFixed(2) + ' ms', 8, 15)
      c.fillText((20 * Math.log10(Math.max(peak, 1e-6))).toFixed(1) + ' dBFS', 480, 15)
      if (radio) {
        c.fillStyle = '#ffdc91'
        c.fillRect((needle * 600) / top, 0, 2, 54)
        c.fillText(Math.round(needle) + ' Hz', (needle * 600) / top + 5, 47)
      }
    }, 45)
    const radio = ['morse', 'pulse', 'hybrid'].includes(a.mode)
    return () => clearInterval(id)
  }, [a])
  const radio = ['morse', 'pulse', 'hybrid'].includes(a.mode)
  return (
    <>
      <canvas className="scope" width="600" height="200" ref={canvas} />
      <div className="spread mono">
        <span>0</span>
        {(radio ? ['400', '800', '1200', '1600 Hz'] : ['1k', '2k', '3k', '4 kHz']).map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </>
  )
}
