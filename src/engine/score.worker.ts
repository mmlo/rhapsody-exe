import type { Score, NoteEvent } from '../types'
const layers: Record<string, Float32Array<ArrayBuffer>> = {}
const notes: NoteEvent[] = []
const TAU = Math.PI * 2
// Original score, twenty-two four-second phrases in alternating voicings, plus coda.
function compose() {
  const rate = 24000,
    data = new Float32Array(96 * rate)
  let seed = 1975
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1
  function note(at: number, midi: number, length: number, gain: number, voice: number) {
    const part = ['piano', 'vocals', 'bass', 'drums', 'drums', 'guitar', 'other'][voice]
    const layer = (layers[part] ??= new Float32Array(data.length))
    notes.push({
      time: at,
      duration: length,
      midi: voice === 3 ? 36 : voice === 4 ? 42 : midi,
      velocity: Math.round(127 * Math.sqrt(gain)),
      register: voice === 1 ? Math.max(0, Math.min(3, Math.floor((midi - 50) / 6))) : 0,
      bend: [],
      instrument: part,
    })
    let phase = 0,
      noise = 0
    for (let j = 0, i = Math.round(at * rate); j < length * rate && i < data.length; j++, i++) {
      const t = j / rate,
        f = 440 * 2 ** ((midi - 69) / 12)
      phase += (TAU / rate) * (voice === 3 ? 48 + 136 * Math.exp(-36 * t) : f)
      const env =
        Math.min(1, t / (voice === 1 ? 0.7 : 0.006), (length - t) * 7) *
        Math.exp(-(voice === 1 ? 0.26 : voice === 3 ? 9 : voice === 4 ? 17 : 1.5) * t)
      const r = random()
      const s =
        voice === 1
          ? Math.sin(phase) * Math.cos(t * 2) + 0.26 * Math.sin(phase * 2.002)
          : voice === 2
            ? Math.sin(phase + 0.5 * Math.sin(phase * 2))
            : voice === 3
              ? Math.sin(phase)
              : voice === 4
                ? r - noise
                : Math.sin(phase) +
                  0.33 * Math.sin(phase * 2.001) +
                  0.22 * Math.sin(phase * 4.01) * Math.exp(-5 * t)
      layer[i] +=
        (voice === 5
          ? Math.sin(phase + 1.2 * Math.sin(phase * 2) * Math.exp(-4 * t))
          : voice === 6
            ? Math.sin(phase) + 0.35 * Math.sin(phase * 3.1)
            : s) *
        env *
        gain
      noise = r
    }
  }
  const chords = [
    [50, 57, 64, 65, 72],
    [46, 53, 60, 65, 69],
    [48, 55, 62, 67, 71],
    [45, 52, 60, 64, 67],
    [43, 50, 57, 62, 65],
    [46, 53, 60, 64, 69],
    [48, 55, 59, 62, 67],
    [50, 57, 64, 69, 72],
  ]
  for (let b = 0; b < 22; b++) {
    const pos = b * 4,
      c = chords[b % 8]
    for (let k = 1; k < 5; k++) note(pos + k * 0.071, c[k], 5, 0.096, 1)
    const step = b < 3 ? 1 : b < 7 ? 0.5 : b < 12 ? 0.25 : b < 15 ? 0.5 : b < 19 ? 0.25 : 1
    for (let i = 0; i < 4 / step; i++)
      note(
        pos + i * step,
        c[[1, 3, 2, 4, 3, 2, 4, 2][i % 8]] + (i % 7 === 4 ? 12 : 0),
        2,
        0.19 / (1 + (i % 2)),
        0,
      )
    note(pos, c[0] - 12, 4, 0.28, 2)
    if (b >= 3 && b < 21) {
      for (let k = 0; k < 4; k++) note(pos + k + 0.125, c[1 + (k % 3)], 0.92, 0.117, 5)
      note(pos + 0.5, c[3] + 12, 2.8, 0.077, 6)
    }
    if (b >= 7 && b < 19)
      for (let i = 0; i < 8; i++) {
        if (b >= 15 || i % 2 === 0) note(pos + i * 0.5, 0, 0.6, 0.36, 3)
        if (i % 2) note(pos + i * 0.5, 0, 0.28, 0.071, 4)
        note(pos + i * 0.5 + 0.25, 0, 0.15, 0.018, 4)
      }
  }
  note(88, 38, 5, 0.36, 2)
  note(88, 81, 6, 0.22, 0)
  for (const channel of Object.values(layers)) {
    for (let i = 0; i < data.length; i++) {
      channel[i] =
        0.78 * channel[i] +
        (i > 9000 ? channel[i - 9000] * 0.25 : 0) +
        (i > 15000 ? channel[i - 15000] * 0.13 : 0)
      data[i] += channel[i]
    }
  }
  // Apply the same scale to the mix and its individual voices.
  const peak = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0.9)
  for (const channel of [data, ...Object.values(layers)])
    for (let i = 0; i < data.length; i++) channel[i] *= 0.9 / peak
  return data
}
function analyze(x: Float32Array, rate: number, demo: boolean, side?: Float32Array): Score {
  const duration = x.length / rate,
    fps = 30,
    N = 2048
  const centroid: number[] = []
  const rms: number[] = [],
    peak: number[] = [],
    bass: number[] = [],
    mid: number[] = [],
    high: number[] = [],
    width: number[] = [],
    flux: number[] = [],
    pitch: number[] = [],
    chroma: number[][] = [],
    onsets: number[] = [],
    beats: number[] = []
  const re = new Float32Array(N),
    im = re.slice(),
    last = re.slice(),
    window = re.map((_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / N))
  for (let f = 0; f < duration * fps; f++) {
    let sum = 0,
      p = 0,
      s = 0
    for (let j = 0; j < N; j++) {
      const i = Math.floor((f / fps) * rate) + j - N / 2,
        v = x[i] || 0
      sum += v * v
      p = Math.max(p, Math.abs(v))
      re[j] = v * window[j]
      im[j] = 0
      if (side) s += ((side[i] || 0) - v) ** 2
    }
    rms.push(Math.sqrt(sum / N))
    peak.push(p)
    width.push(Math.sqrt(s / (s + sum + 1e-10)))
    for (let i = 1, j = 0; i < N; i++) {
      let h = N >> 1
      while (j & h) {
        j ^= h
        h >>= 1
      }
      j ^= h
      if (i < j) {
        const u = re[i]
        re[i] = re[j]
        re[j] = u
      }
    }
    for (let m = 2; m <= N; m *= 2) {
      const a = Math.cos(TAU / m),
        b = -Math.sin(TAU / m)
      for (let i = 0; i < N; i += m) {
        let u = 1,
          v = 0
        for (let j = i; j < i + m / 2; j++) {
          const k = j + m / 2,
            r = u * re[k] - v * im[k],
            q = v * re[k] + u * im[k]
          re[k] = re[j] - r
          im[k] = im[j] - q
          re[j] += r
          im[j] += q
          const tmp = u * a - v * b
          v = u * b + v * a
          u = tmp
        }
      }
    }
    let l = 0,
      m = 0,
      h = 0,
      d = 0,
      weight = 0,
      total = 0,
      strong = 0,
      hz = 0
    const c = Array(12).fill(0)
    for (let i = 1; i < N / 2; i++) {
      const mag = Math.sqrt(re[i] ** 2 + im[i] ** 2),
        freq = (i * rate) / N
      weight += mag * freq
      total += mag
      d += Math.max(0, mag - last[i])
      last[i] = mag
      if (freq < 180) l += mag ** 2
      else if (freq < 2400) m += mag ** 2
      else h += mag ** 2
      if (freq > 60 && freq < 1500) {
        c[(Math.round(69 + 12 * Math.log2(freq / 440)) + 120) % 12] += mag
        if (mag > strong) {
          strong = mag
          hz = freq
        }
      }
    }
    centroid.push(weight / (total || 1))
    bass.push(Math.sqrt(l))
    mid.push(Math.sqrt(m))
    high.push(Math.sqrt(h))
    flux.push(d)
    pitch.push(hz)
    chroma.push(c.map((v) => v / (Math.max(...c) || 1)))
  }
  for (const a of [rms, bass, mid, high, flux]) {
    const norm = a.slice().sort((a, b) => a - b)[Math.floor(a.length * 0.99)] || 1
    a.forEach((v, i) => (a[i] = Math.min(1, v / norm)))
  }
  for (let i = 1; i < flux.length - 1; i++)
    if (
      flux[i] > 0.14 &&
      flux[i] > flux[i - 1] &&
      flux[i] >= flux[i + 1] &&
      i / fps - (onsets.at(-1) ?? -1) > 0.105
    ) {
      onsets.push(i / fps)
      if (i / fps - (beats.at(-1) ?? -1) > 0.36) beats.push(i / fps)
    }
  const starts = demo
    ? [0, 12, 28, 48, 60, 76, 88]
    : [0, 0.1, 0.25, 0.48, 0.68, 0.84, 0.965].map(
        (t) => onsets.find((v) => v >= duration * t && v < duration * (t + 0.025) && !!t) ?? duration * t,
      )
  if (!demo)
    for (const [i, time] of onsets.entries()) {
      const pos = Math.round(time * fps),
        freq = pitch[pos]
      if (freq)
        notes.push({
          instrument: 'other',
          time,
          duration: Math.min(0.75, (onsets[i + 1] ?? duration) - time),
          midi: Math.round(69 + 12 * Math.log2(freq / 440)),
          velocity: Math.max(1, Math.round(127 * rms[pos])),
          register: 0,
          bend: [],
        })
    }
  notes.sort((a, b) => a.time - b.time)
  return {
    centroid,
    notes,
    duration,
    starts,
    fps,
    rms,
    peak,
    bass,
    mid,
    high,
    width,
    flux,
    pitch,
    chroma,
    onsets,
    beats,
  }
}
self.onmessage = ({ data }) => {
  const x = data.pcm || compose(),
    rate = data.rate || 24000
  const score = analyze(x, rate, !data.pcm, data.side)
  if (!data.pcm) {
    score.stems = Object.fromEntries(Object.keys(layers).map((k) => [k, '']))
    score.activation = Object.fromEntries(
      Object.entries(layers).map(([k, v]) => [
        k,
        score.rms.map((_, j) => {
          let q = 0
          for (let i = j * 800; i < (j + 1) * 800; i += 8) q += v[i] * v[i]
          return Math.min(1, Math.sqrt(q) * 1.8)
        }),
      ]),
    )
  }
  self.postMessage(
    { score, pcm: data.pcm ? null : x, layers: data.pcm ? undefined : layers },
    { transfer: data.pcm ? [] : [x.buffer, ...Object.values(layers).map((v) => v.buffer)] },
  )
}
