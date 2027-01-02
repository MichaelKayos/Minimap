import type { AbsolutePath, SessionId } from '../../shared/brands'
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import { messages } from '../../shared/i18n/current'
import type { StartPhase } from '../../shared/session-progress'
import type { AttachId, StartInput } from '../ports/claude-cli'
import type { RunInTerminal, NewSessionDependencies } from './new-session'
import type { StartTools } from './start-tools'
import type { backgroundWriter } from './background-writer'
import { launchDirect, type DirectStartOutcome } from './direct-start'
import { launch } from './launch-background'
export type StartedOutcome = { sessionId: SessionId; attachId: AttachId; cwd: AbsolutePath } | DirectStartOutcome

export async function launchPrepared(
  dependencies: NewSessionDependencies,
  filled: StartInput,
  cwd: AbsolutePath,
  env: Readonly<Record<string, string>> | undefined,
  options: {
    configs: StartTools['configs']
    progress: (phase: StartPhase) => void
    viaTerminal: RunInTerminal | undefined
    accepted?: ReturnType<typeof backgroundWriter>['accepted'] | undefined
  }
): Promise<StartedOutcome> {
  const direct = dependencies.directTerminalFor?.(filled.providerId)
  if (direct) return launchDirect(dependencies, direct, filled, cwd, env, options.progress)
  if (filled.providerId && filled.providerId !== DEFAULT_PROVIDER_ID)
    return { failure: { kind: 'invalid-input', message: messages().failures.common.executionDenied } }
  return launch(dependencies, { ...filled, ...options.configs }, cwd, env, {
    progress: options.progress,
    viaTerminal: options.viaTerminal,
    accepted: options.accepted
  })
}
