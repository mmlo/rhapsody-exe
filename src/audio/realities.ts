export type PerformanceMode = 'synth' | 'machine' | 'box' | 'network' | 'retro'
export interface RealityOptions {
  profile: 'psg' | 'chip' | 'fm' | 'expanded'
  voices: number
  wave: 'square' | 'pulse' | 'triangle' | 'saw' | 'fm'
  duty: number
  clock: number
  decay: number
  noise: boolean
  depth: number
  bitMode: 'sign' | 'pdm' | 'sigma' | 'filtered'
  oversample: number
  cutoff: number
  shape: number
  removeRank: number
  phase: number
}

export const realityDefaults: RealityOptions = {
  profile: 'chip',
  voices: 4,
  wave: 'pulse',
  duty: 0.25,
  clock: 1,
  decay: 1,
  noise: true,
  depth: 8,
  bitMode: 'sigma',
  oversample: 8,
  cutoff: 8500,
  shape: 0.95,
  removeRank: 0,
  phase: 0,
}
export const silentReport = () => ({
  voices: 0,
  resonators: 0,
  oscillators: 0,
  instructions: [] as string[],
  bits: '',
  density: 0,
  error: 0,
  reconstruction: 0,
  noiseSpectrum: [] as number[],
  processedRate: 0,
})
