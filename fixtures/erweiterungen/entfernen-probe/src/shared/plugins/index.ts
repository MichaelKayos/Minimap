/** Die Liste der Probe-Erweiterungen, wie `corePlugins` nach erweiterungen/23 in einem Aufruf. */
import { checkedPlugins } from './define'
import { nutzerPlugin } from './nutzer'
import { probePlugin } from './probe'
import { verflochtenPlugin } from './verflochten'

export const corePlugins = checkedPlugins([
  probePlugin,
  // Zwischen zwei Einträgen ein Kommentar.
  verflochtenPlugin,
  nutzerPlugin
] as const)
