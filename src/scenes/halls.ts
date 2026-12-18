import { musicMachine } from './musicMachine'
import { choir } from './choir'

export function createHall(chapter: 2 | 3) {
  return chapter === 2 ? musicMachine() : choir()
}
