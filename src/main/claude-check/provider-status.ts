/**
 * Anbieteragnostische Startprüfung (gemini-integration/02): Prüft alle
 * registrierten AgentProvider im Hintergrund und meldet den gemeinsamen Stand
 * (`anyReady`, sobald mindestens ein Anbieter bereit ist).
 */
import * as v from 'valibot'
import {
  DEFAULT_PROVIDER_ID,
  agentProviderIdSchema,
  type AgentProviderId,
  type ProviderAuthStatus,
  type ProviderCheckEntry,
  type ProvidersCheckStatus
} from '../../shared/agent-provider'
import type { ClaudeStatus } from '../../shared/claude-check'
import type { AgentProvider } from '../ports/agent-provider'
import { createStatusKeeper } from './status-keeper'

export interface ProviderStatusKeeper {
  /** Der Stand jetzt. Vor dem ersten `start` gilt die Prüfung als laufend und beginnt. */
  status(): ProvidersCheckStatus
  /** Beginnt die Prüfung, falls sie noch nie lief. */
  start(): void
  /** Prüft neu; läuft schon eine Prüfung, gilt deren Ergebnis. */
  recheck(): Promise<ProvidersCheckStatus>
}

interface ProviderStatusOptions {
  providers: readonly Pick<AgentProvider, 'id' | 'authStatus'>[]
  checkClaude: () => Promise<ClaudeStatus>
  changed: (status: ProvidersCheckStatus) => void
  onError?: (error: unknown) => void
}

function mapAuthStatus(id: AgentProviderId, status: ProviderAuthStatus): ProviderCheckEntry {
  if (status === 'signed-in') return { id, state: 'ready' }
  if (status === 'signed-out') return { id, state: 'signed-out' }
  return { id, state: 'unavailable' }
}

function mapClaudeStatus(id: AgentProviderId, status: ClaudeStatus): ProviderCheckEntry {
  if (status.state === 'ok') return { id, state: 'ready' }
  if (status.state === 'failed') return { id, state: 'unavailable', detail: status.missing }
  return { id, state: 'unavailable' }
}

export function providerStatusKeeper(options: ProviderStatusOptions): ProviderStatusKeeper {
  const { checkClaude, changed, onError = () => undefined } = options
  const known = options.providers.flatMap((provider) => {
    const parsed = v.safeParse(agentProviderIdSchema, provider.id)
    return parsed.success ? [{ id: parsed.output, provider }] : []
  })

  async function checkOne({
    id,
    provider
  }: {
    id: AgentProviderId
    provider: Pick<AgentProvider, 'id' | 'authStatus'>
  }): Promise<ProviderCheckEntry> {
    try {
      if (id === DEFAULT_PROVIDER_ID) return mapClaudeStatus(id, await checkClaude())
      return mapAuthStatus(id, await provider.authStatus())
    } catch (error) {
      onError(error)
      return {
        id,
        state: 'unavailable',
        detail: error instanceof Error ? error.message : String(error)
      }
    }
  }

  return createStatusKeeper({
    checking: () => ({
      state: 'checking',
      providers: known.map(({ id }) => ({ id, state: 'checking' })),
      anyReady: false
    }),
    run: async () => {
      const entries = await Promise.all(known.map(checkOne))
      const anyReady = entries.some((entry) => entry.state === 'ready')
      return { state: anyReady ? 'ok' : 'unavailable', providers: entries, anyReady }
    },
    changed
  })
}
