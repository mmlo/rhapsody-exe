export const defaults = {
  gravity: 1,
  entropy: 0.5,
  count: 1,
  turbulence: 0.6,
  speed: 1,
  expansion: 1,
  harmony: 1,
  temperature: 0.5,
  physics: 1,
  mechanical: 1,
  propagation: 1,
  sensitivity: 1,
  camera: 1,
  complexity: 1,
  seed: 1975,
  mass: 1,
  spin: 1,
  disk: 1,
  lens: 1,
  distance: 1,
}
export type Options = typeof defaults
export type Key = keyof Options
export const bounds = (k: Key) =>
  k === 'seed'
    ? [1, 9999, 1]
    : k === 'speed' || k === 'spin'
      ? [-2, 3, 0.05]
      : ['count', 'mass', 'distance', 'expansion'].includes(k)
        ? [0.3, 1.8, 0.05]
        : k === 'temperature'
          ? [0, 1, 0.01]
          : [0, 2, 0.05]
export function readOptions(search: string) {
  const params = new URLSearchParams(search),
    opts = { ...defaults }
  for (const k of Object.keys(opts) as Key[]) {
    const [min, max, step] = bounds(k),
      v = Number(params.get(k))
    if (params.get(k)?.trim() && Number.isFinite(v) && v >= min && v <= max)
      opts[k] = Number((Math.round(v / step) * step).toFixed(3))
  }
  return opts
}
export function link(opts: Options, time: number) {
  const params = new URLSearchParams({ t: time.toFixed(2) })
  for (const k of Object.keys(opts) as Key[]) if (opts[k] !== defaults[k]) params.set(k, String(opts[k]))
  return '?' + params
}
export function rng(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function chapterAt(t: number, starts: number[]) {
  return Math.max(
    0,
    starts.findLastIndex((s) => t >= s),
  )
}

export const worlds=['birth','fourier','machine','choir','universe','blackhole','ending','studio']
export const presets:[string,string,number,Partial<Options>][]=[
 ['The Big Bang','O Big Bang',4,{expansion:1.8,propagation:2,count:1.6,gravity:.45,speed:2.1,temperature:.8}],
 ['Zero Gravity','Gravidade zero',4,{gravity:0,physics:0,expansion:1.6,temperature:.1,entropy:.2}],
 ['Infinite Harmony','Harmonia infinita',4,{harmony:2,entropy:0,complexity:2,gravity:1.4,speed:.45,seed:34}],
 ['Mechanical Chaos','Caos mecânico',2,{mechanical:2,propagation:1.9,seed:476}],
 ['Frozen Time','Tempo congelado',4,{speed:0,camera:0,sensitivity:0,temperature:0,count:1.4}],
 ['Entropy','Entropia',4,{entropy:2,turbulence:2,seed:975,speed:-1.4,count:1.3}],
 ['Singularity','Singularidade',5,{mass:1.6,lens:2,distance:.8,spin:-1.2,temperature:.1}],
 ['Solar Storm','Tempestade solar',5,{mass:.65,disk:1.9,speed:2.7,temperature:1,turbulence:1.9}],
 ['The Last Note','A última nota',6,{speed:.3,seed:482}],
]
