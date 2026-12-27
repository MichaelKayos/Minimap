/**
 * Die Kern-Erweiterungen samt ihrem Vertrag, in der Folge von `corePlugins` (`./index.ts`). Nur der Vertrag
 * (`src/shared/contract/index.ts`) und die Haupt-Teile (`src/main/ipc/plugins/index.ts`) nehmen diese Liste; die
 * Oberfläche nimmt `corePlugins`, damit die Schemas des Vertrags nicht vor dem ersten Bild laden (`npm run budget`).
 */
import { azureDevOpsWithContract } from './azure-devops/contract'
import { canvasWithContract } from './canvas/contract'
import { diagramsWithContract } from './diagrams/contract'
import { designStudioWithContract } from './design-studio/contract'
import { extensionDevelopmentWithContract } from './extension-development/contract'
import type { Plugin } from './define'
import { gitWithContract } from './git/contract'
import { gitControlCenterWithContract } from './git-control-center/contract'
import { inboxWithContract } from './inbox/contract'
import { interactionsWithContract } from './interactions/contract'
import { pullRequestsWithContract } from './pull-requests/contract'
import { githubControlCenterWithContract } from './github-control-center/contract'
import { studioAssistantsWithContract } from './studio-assistants/contract'
import { systemMonitorWithContract } from './system-monitor/contract'
import { harnessDetailsWithContract } from './harness-details/contract'
import { worktreesWithContract } from './worktrees/contract'

export const corePluginsWithContract = [
  gitWithContract,
  gitControlCenterWithContract,
  designStudioWithContract,
  studioAssistantsWithContract,
  systemMonitorWithContract,
  harnessDetailsWithContract,
  inboxWithContract,
  canvasWithContract,
  diagramsWithContract,
  worktreesWithContract,
  interactionsWithContract,
  pullRequestsWithContract,
  githubControlCenterWithContract,
  azureDevOpsWithContract,
  extensionDevelopmentWithContract
] as const satisfies readonly Plugin[]

export type CorePluginsWithContract = typeof corePluginsWithContract
