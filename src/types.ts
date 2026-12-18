export interface NoteEvent {time:number;duration:number;midi:number;velocity:number;instrument:string;bend:number[];register:number}
export interface Score {
  notes?: NoteEvent[]
  sections?: [number,string,string][]
  centroid?: number[]
  harmonic?: number[]
  percussive?: number[]
  activation?: Record<string, number[]>
  vocalPitch?: number[]
  vocalWidth?: number[]
  duration: number
  starts: number[]
  fps: number // seven starts in seconds, includes 0
  onsets: number[]
  beats: number[]
  rms: number[]
  peak: number[]
  bass: number[]
  mid: number[]
  high: number[]
  flux: number[]
  width: number[] // all [0,1] sampled at fps
  pitch: number[] // Hz
  chroma: number[][] // frame-major
  stems?: Record<string, string> // relative URLs from directory containing score.json
}
export interface Frame {
  register?:number
  opts?: import("./engine/options").Options
  target?:string
  t: number
  local: number
  progress: number
  score: Score
  index: number // index = feature frame
  rms: number
  bass: number
  mid: number
  high: number
  flux: number
  width: number
  pitch: number
  chroma: number[]
  pulse: number // decay 1..0 from last onset
  aspect: number
  motion: number // 0 reduced to 1 normal
  x: number
  y: number
  zoom: number // normalized drag [-1,1], zoom 0.5..3
  follow: boolean
  quality: number // 0 low to 3 ultra
}
