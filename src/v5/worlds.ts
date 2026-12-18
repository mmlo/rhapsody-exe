import { mechanism } from './worldMechanism'
import { musicBox } from './worldBox'
import { network } from './worldNetwork'
import { radio } from './worldRadio'
import { retro } from './worldRetro'

const builders = { machine: mechanism, box: musicBox, network, radio, retro }
export type WorldKind = keyof typeof builders
export function createWorld(kind: WorldKind) {
  return builders[kind]()
}
