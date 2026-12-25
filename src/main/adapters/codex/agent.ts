/**
 * Codex als Anbieter von Agenten-Turns (agent-inbox/17): der Stand der Anmeldung nach `codex login status` und die Turns
 * über den App Server. Ob die CLI mit ChatGPT oder nur mit einem API-Schlüssel angemeldet ist, prüft erst der Turn.
 */
import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import type { AgentProvider } from '../../ports/agent-provider'
import type { CliCalls } from '../../ports/agent-cli'
import type { PlatformId } from '../../ports/host-platform'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import { inboxProgram } from '../inbox-program'
import { codexAccount } from './account'
import { codexTurns, type CodexTurnsDeps } from './agent-turns'

type CodexAgent = Required<Pick<AgentProvider, 'authStatus' | 'turns'>>

export function codexAgent(
  calls: Pick<CliCalls, 'prepare' | 'programs'>,
  platform: PlatformId,
  promptText: PromptTextOf | undefined,
  place: Pick<CodexTurnsDeps, 'home' | 'folderServer' | 'hooksFolders'>
): CodexAgent {
  const account = codexAccount(calls)
  return {
    async authStatus(): Promise<ProviderAuthStatus> {
      const state = await account.signIn()
      return state === 'unreachable' ? 'unavailable' : (state ?? 'unknown')
    },
    turns: codexTurns({ ...place, calls, platform, promptText, inboxProgram: () => inboxProgram(platform) })
  }
}
