/** Die Haupt-Teile als Array, wie `mainPlugins` heute. */
import { nutzerMain } from './nutzer'
import { probeMain } from './probe'
import { verflochtenMain } from './verflochten'

export const mainPlugins = [probeMain, verflochtenMain, nutzerMain] as const
