import type { NoteEvent } from '../types'
export interface Strike extends NoteEvent {
  id: number // original note index
  launch: number // seconds (contact is .time)
  lane: number // midi % 17 for machine, % 24 for box
  disabled: boolean
  route: number // 0..5
  alternate: boolean
  delay: number // seconds
  lost: boolean
  sourceTime: number // original note time
}
export interface WorldData {
  pt?: boolean
  waveform?: Float32Array
  spectrum?: Uint8Array
  instructions?: string[]
  decoded?: string
  clockTime?: number
  events: Strike[] // all in time order incl. disabled or lost. filter visible
  hero?: Strike
  follow: boolean
  blocked: string // instrument, 'all' or ''
  tune: number // Hz
  strength: number // 0-1
  voices: number
  bits: number
  fault: number // 0 intact, 1 Europe, 2 cable, 3 router
  backup: boolean
  winding: number // transport rate
}
