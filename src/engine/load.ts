import type { Transport } from '../audio/transport'
import type { Score } from '../types'

export async function prepare(a: Transport, progress: (n: number) => void, file?: File) {
  progress(5)
  if (__PRIVATE__ && !file) {
    const media = await Promise.all(
      ['score.json', 'master.mp3'].map(async (path) => {
        const r = await fetch('./' + path)
        if (!r.ok) throw Error('HTTP ' + r.status)
        return r
      }),
    )
    progress(24)
    const [score, bytes] = await Promise.all([media[0].json() as Promise<Score>, media[1].arrayBuffer()])
    progress(65)
    const b = await a.decode(bytes)
    if (Math.abs(b.duration - score.duration) > 0.1) throw Error('Duration mismatch')
    a.load(b, score)
    progress(100)
    return score
  }
  const buffer = file ? await a.decode(await file.arrayBuffer()) : null
  progress(35)
  if (buffer && (buffer.duration < 2 || buffer.duration > 1200)) throw Error('2 s – 20 min')
  const worker = new Worker(new URL('./score.worker.ts', import.meta.url), { type: 'module' })
  try {
    const { score, pcm, layers } = await new Promise<{
      score: Score
      layers?: Record<string, Float32Array<ArrayBuffer>>
      pcm: Float32Array<ArrayBuffer>
    }>((resolve, reject) => {
      worker.onerror = (e) => reject(Error(e.message))
      worker.onmessage = (e) => resolve(e.data)
      worker.postMessage(
        buffer
          ? {
              pcm: buffer.getChannelData(0),
              rate: buffer.sampleRate,
              side: buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null,
            }
          : {},
      )
    })
    progress(90)
    const b = buffer || a.context.createBuffer(1, pcm.length, 24000)
    if (!buffer) b.copyToChannel(pcm, 0)
    a.load(b, score, './', layers)
    progress(100)
    return score
  } finally {
    worker.terminate()
  }
}
