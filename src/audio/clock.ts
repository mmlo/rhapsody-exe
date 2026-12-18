import type { Band } from './fft'
import type { Radio, Transmission } from './protocol'
import type { PerformanceMode, RealityOptions } from './realities'
export type Mode = 'master' | 'bit' | PerformanceMode | 'stems' | 'fourier' | Transmission
export type Loop = [number, number] | null

export interface Anchor {
  when: number
  position: number
  rate: number
  duration: number
  loop: Loop
}

export const fadeTime = 0.009
export interface Command extends Anchor {
  equalPower?: boolean
  mode: Mode | 'off'
  count: number
  solo: number
  radio: Radio
  band: Band
  instrument: string
  register: number
  options: RealityOptions
}

export function positionAt(now: number, state: Anchor) {
  const time = state.position + Math.max(0, now - state.when) * state.rate
  const loop = state.loop
  if (loop && time >= loop[1]) return loop[0] + ((time - loop[1]) % (loop[1] - loop[0]))
  return Math.min(time, state.duration)
}
