import type { DialogHost } from '../ports/host-dialog'
import type { NativeFolders } from '../ports/native-folders'
import { pathPlatformFor } from '../../shared/path-containment'
import type { ScopeOf } from '../page/connection-scope'
import type { WindowRegistry } from '../ports/window-registry'
import {
  startNewSession,
  resumeSession,
  type Sessions,
  type NewSessionDependencies,
  type ResumeDependencies
} from '../sessions'
import type { Terminals } from '../terminal'
import { createInteractiveExecutor } from '../workflows'
import { createPromptPort } from './workflow-session-delivery'

interface Parts {
  claimWriter: NativeFolders['claimWriter']
  dialog: Pick<DialogHost, 'message'>
  start: NewSessionDependencies
  resume: ResumeDependencies
  list: Pick<Sessions, 'environmentSessions' | 'isHiddenSession' | 'listedAfresh' | 'schedulePush'>
  terminals: Pick<Terminals, 'terminalOwner' | 'beginPrompt' | 'endPrompt' | 'isStopping' | 'terminalForInput'>
  scopeOf: ScopeOf
  registry: Pick<WindowRegistry, 'environmentOf'>
}

export function createWorkflowInteractive(parts: Parts) {
  const port = createPromptPort({
    claimWriter: parts.claimWriter,
    permitted: (root, cwd, model) => parts.start.terminalAllowed?.(root, cwd, model) ?? false,
    list: parts.list,
    dialog: parts.dialog,
    platform: pathPlatformFor(parts.start.platform.id),
    terminals: parts.terminals,
    scopeOf: parts.scopeOf,
    project: (page) => parts.registry.environmentOf(page)?.path,
    start: ({ environment, page, signal, cwd, stillAllowed, takeWriter }, input) =>
      startNewSession(
        { ...parts.start, canLaunch: stillAllowed, ...(takeWriter && { reserveManual: takeWriter }) },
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
      resumeSession(
        { ...parts.resume, canLaunch: stillAllowed, ...(takeWriter && { reserveManual: takeWriter }) },
        environment,
        id,
        page
      )
  })
  return createInteractiveExecutor(port)
}
