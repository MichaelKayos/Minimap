import type * as v from 'valibot'
import type { StartInput } from '../../shared/sessions/provider-io'
import type { AbsolutePath } from '../../shared/brands'
import type { terminalSources, TerminalOptions } from '../../shared/sessions/provider-offer'
import type {
  AgentProvider,
  AgentSessions,
  AgentTurns,
  DirectTerminalSessions,
  TerminalCommand
} from './agent-provider'
import type { NativeAgentProvider, NativeReply } from './native-agent-provider'

type Catalogue = v.InferOutput<typeof terminalSources>
type Terminal = {
  availability(): Promise<NativeReply<Catalogue> | { reason: 'checking' }>
} & (
  | {
      strategy: 'background'
      jobs: AgentSessions
      /** Startet ohne Klick und verweigert dabei einzelne Werkzeuge (`StartInput.unattended`, workflows/74). */
      unattended?: true
    }
  | {
      strategy: 'direct'
      sessions?: Omit<DirectTerminalSessions, 'startCommand'>
      launch(
        cwd: AbsolutePath,
        options: TerminalOptions & Pick<StartInput, 'profile'>,
        prompt?: string,
        env?: Readonly<Record<string, string>>
      ): Promise<NativeReply<TerminalCommand>>
    }
)

export interface ProviderInstance {
  readonly instanceId: string
  readonly authStatus?: AgentProvider['authStatus']
  readonly terminal?: Terminal
  readonly catalogue?: Pick<AgentSessions, 'listAgents' | 'listSessions' | 'metadata'>
  readonly native?: NativeAgentProvider
  readonly turns?: AgentTurns | undefined
}
