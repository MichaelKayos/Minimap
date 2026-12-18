/**
 * Die Haupt-Teile der Kern-Erweiterungen (erweiterungen/03), in der Folge von `corePlugins`
 * (`src/shared/plugins/index.ts`). `satisfies` prüft, dass jede Erweiterung der Liste hier ihren Teil hat;
 * `routeAll` startet sie.
 */
import type { CorePlugins } from '../../../shared/plugins'
import { canvasMain } from './canvas'
import type { MainPartsOf, PortsOf } from './define'
import { inboxMain } from './inbox'
import { interactionsMain } from './interactions'
import { systemMonitorMain } from './system-monitor'
import { worktreesMain } from './worktrees'

export const mainPlugins = [
  systemMonitorMain,
  inboxMain,
  canvasMain,
  worktreesMain,
  interactionsMain
] as const satisfies MainPartsOf<CorePlugins>

/** Die Ports, die nur Erweiterungen brauchen; die Adapter baut `app/host-parts.ts` (erweiterungen/05). */
export type PluginPorts = PortsOf<typeof mainPlugins>
