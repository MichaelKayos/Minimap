/**
 * Die Haupt-Teile der Kern-Erweiterungen (erweiterungen/03), je Erweiterung unter ihrer `id` (erweiterungen/19); die
 * Folge gibt `corePluginsWithContract` (`src/shared/plugins/contracts.ts`, `inPluginOrder`): die Daten samt Vertrag,
 * die nur Haupt und Preload laden. `satisfies` prüft, dass jede Erweiterung der Liste hier ihren Teil hat und keiner
 * zu viel steht; `routeAll` meldet sie an.
 */
import { corePluginsWithContract, type CorePluginsWithContract } from '../../../shared/plugins/contracts'
import { inPluginOrder } from '../../../shared/plugins/parts-by-id'
import { azureDevOpsMain } from './azure-devops'
import { canvasMain } from './canvas'
import type { MainPartsById, PortsOf } from './define'
import { diagramsMain } from './diagrams'
import { designStudioMain } from './design-studio'
import { studioAssistantsMain } from './studio-assistants'
import { extensionDevelopmentMain } from './extension-development'
import type { TracePorts } from '../../diagnostics'
import type { GitMain } from './git'
import { gitControlCenterMain } from './git-control-center'
import { inboxMain } from './inbox'
import { interactionsMain } from './interactions'
import { systemMonitorMain } from './system-monitor'
import { harnessDetailsMain } from './harness-details'
import { pullRequestsMain } from './pull-requests'
import { githubControlCenterMain } from './github-control-center'
import { worktreesMain } from './worktrees'

export function mainPlugins(traces: TracePorts, gitMain: GitMain) {
  const plugins = {
    git: gitMain,
    'git-control-center': gitControlCenterMain,
    'system-monitor': systemMonitorMain(traces.openMonitor),
    'harness-details': harnessDetailsMain,
    inbox: inboxMain,
    canvas: canvasMain,
    diagrams: diagramsMain,
    worktrees: worktreesMain,
    interactions: interactionsMain,
    'pull-requests': pullRequestsMain,
    'github-control-center': githubControlCenterMain,
    'azure-devops': azureDevOpsMain,
    'extension-development': extensionDevelopmentMain,
    'design-studio': designStudioMain,
    'studio-assistants': studioAssistantsMain
  } as const satisfies MainPartsById<CorePluginsWithContract>

  /** Die Haupt-Teile in der Folge von `corePluginsWithContract`, mit ihren genauen Typen: So liest `routeAll` sie. */
  return inPluginOrder(corePluginsWithContract, plugins)
}

/** Die Ports, die nur Erweiterungen brauchen; die Adapter baut `app/host-parts.ts` (erweiterungen/05). */
export type PluginPorts = PortsOf<ReturnType<typeof mainPlugins>>
