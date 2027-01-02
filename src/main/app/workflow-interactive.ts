import type { PromptTextOf } from '../../shared/prompts/text-of'
import { targets } from '../../shared/provider-settings'
import type { DialogHost } from '../ports/host-dialog'
import type { GitWorkflow } from '../ports/git'
import type { NativeFolders } from '../ports/native-folders'
import { pathPlatformFor } from '../../shared/path-containment'
import type { ScopeOf } from '../page/connection-scope'
import type { WindowRegistry } from '../ports/window-registry'
import {
  terminalStarts,
  sessionControl,
  type Sessions,
  type NewSessionDependencies,
  type ResumeDependencies
} from '../sessions'
import type { Terminals } from '../terminal'
import { createInteractiveExecutor } from '../workflows'
import { createPromptPort, type PromptUse } from './workflow-session-delivery'
import { workflowAccounts } from './workflow-account'
import type { WorkflowAgents } from './workflow-agents'
import { nativePrompts } from './workflow-native-delivery'
import type { NativeSessions } from '../sessions'
import type { ProviderPolicy } from '../providers'
import type { UnattendedAccount } from '../ports/unattended-account'

interface Parts {
  autoHidden: (folder: string) => Promise<boolean>
  claimWriter: NativeFolders['claimWriter']
  agents: WorkflowAgents
  allows: ProviderPolicy['allows']
  accounts?: UnattendedAccount | undefined
  native: NativeSessions
  dialog: Pick<DialogHost, 'message'>
  start: NewSessionDependencies
  resume: ResumeDependencies
  list: Pick<Sessions, 'environmentSessions' | 'isHiddenSession' | 'listedAfresh' | 'schedulePush'>
  terminals: Pick<Terminals, 'terminalOwner' | 'beginPrompt' | 'endPrompt' | 'isStopping' | 'terminalForInput'>
  scopeOf: ScopeOf
  text: PromptTextOf
  registry: Pick<WindowRegistry, 'environmentOf'>
  git: Pick<GitWorkflow, 'head'>
}

/** Ein Auftrag startet ohne Klick am Anbieter, darum gilt die Regel für Automatisierung, je Anbieter und Art. */
function permits(allows: ProviderPolicy['allows'], root: string, cwd: string, use?: PromptUse) {
  const { target, model, readOnly } = use ?? { target: targets.background, model: undefined, readOnly: false }
  const { instanceId, kind } = target
  const native = kind === 'native' && { profile: readOnly ? ('read-only' as const) : ('approval' as const) }
  // Ohne Modell wählt der native Start eines aus dem erlaubten Angebot und prüft es vor dem Senden.
  // Das Konto prüfen `workflowAccounts` und der Start selbst: `claude` heißt hier das Standardkonto des Ordners.
  return allows(
    root,
    { instanceId, kind, existing: true, autonomous: true, model, preview: !!native && !model, ...native },
    cwd
  )
}

export function createWorkflowInteractive(parts: Parts) {
  const platform = pathPlatformFor(parts.start.platform.id)
  const port = createPromptPort({
    claimWriter: parts.claimWriter,
    permitted: (root, cwd, use) => permits(parts.allows, root, cwd, use),
    accepts: (request, target) => parts.agents.accepts(target, request),
    autoHidden: parts.autoHidden,
    maySend: (root, id) =>
      !!parts.resume.service && parts.resume.service.commands.permits('workflow', 'sessions.send', id, root, true),
    native: nativePrompts(parts.native, platform),
    list: parts.list,
    dialog: parts.dialog,
    platform,
    terminals: parts.terminals,
    scopeOf: parts.scopeOf,
    project: (page) => parts.registry.environmentOf(page)?.path,
    accounts: parts.accounts && workflowAccounts(parts.accounts, parts.resume.cli),
    start: ({ environment, page, signal, cwd, stillAllowed, takeWriter, workflowRun }, input) =>
      terminalStarts.start(
        {
          ...parts.start,
          ...(workflowRun && { starter: { starter: 'workflow', starterRef: workflowRun } }),
          canLaunch: stillAllowed,
          ...(takeWriter && { reserveManual: takeWriter })
        },
        environment,
        input,
        page,
        undefined,
        undefined,
        cwd ? { kind: 'existing', path: cwd } : undefined,
        undefined,
        signal
      ),
    resume: ({ environment, page, stillAllowed, takeWriter }, id) =>
      sessionControl.resume(
        'terminal',
        { ...parts.resume, canLaunch: stillAllowed, ...(takeWriter && { reserveManual: takeWriter }) },
        environment,
        id,
        page
      )
  })
  return createInteractiveExecutor({
    ...port,
    text: parts.text,
    agentFor: parts.agents.resolve,
    async head(folder) {
      const head = await parts.git.head(folder)
      return 'value' in head ? head.value.trim() : undefined
    }
  })
}
