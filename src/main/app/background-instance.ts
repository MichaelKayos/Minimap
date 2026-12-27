import type { ClaudeStatus } from '../../shared/claude-check'
import { efforts, models } from '../../shared/new-session'
import type { AgentProvider, AgentSessions } from '../ports/agent-provider'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { ProviderInstance } from '../ports/provider-instance'

/** Claude als Instanz: für das erste Konto beim Zusammenbau, für jedes weitere, sobald es eingetragen ist. */
export function backgroundInstance(
  agent: AgentProvider & { sessions: AgentSessions },
  status: () => ClaudeStatus,
  native?: NativeAgentProvider
): ProviderInstance {
  return {
    instanceId: agent.id,
    ...(native && { native }),
    authStatus: () => agent.authStatus(),
    turns: agent.turns,
    terminal: {
      strategy: 'background',
      unattended: true,
      jobs: agent.sessions,
      async availability() {
        const { state } = status()
        if (state === 'checking') return { reason: 'checking' }
        if (state === 'failed') return { reason: 'unavailable' }
        return { value: { models: models.map((id) => ({ id, efforts: [...efforts], defaultEffort: null })) } }
      }
    }
  }
}
