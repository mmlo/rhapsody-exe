import type { Scene, Group } from 'three'
import type { Frame } from '../types'
import type { prepare } from './score'
type Rig = {
  root: Group
  shots: [string, number, number, number, number, number, number][]
  span: number
  height: number
  animate: (frame: Frame) => void
}
export function createModels(
  scene: Scene,
  tracks: ReturnType<typeof prepare>['tracks'],
  quality: number,
): (id: number, piece: number) => Rig
