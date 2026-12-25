/**
 * Aggregiert mehrere registrierte `AgentProvider` mit `sessions` zu einer
 * gemeinsamen `AgentSessions`-Sicht: parallele Session-Liste, Aktivitätsabfrage,
 * Transkript-Beobachtung und Verlauf für die Leseansicht.
 *
 * Fehler einzelner Zusatz-Anbieter werden abgefangen, damit der Standardanbieter
 * unabhängig arbeitsfähig bleibt.
 */
import { refusalFailure } from '../../shared/cli-calls/refusal'
import { isCallRefusal } from '../../shared/cli-calls/types'
import { messages } from '../../shared/i18n/current'
import { directAliases, translatedCatalogue } from './direct-aliases'
import type { DirectBindings } from '../ports/session-origins'
import type { SessionOwnership } from '../providers'
import type { DirectTerminalSessions } from '../ports/agent-provider'
import type { SessionId } from '../../shared/brands'
import type { ListedAgent } from '../../shared/sessions/provider-io'
import type { AgentProvider, AgentSessions, SessionListingOptions } from '../ports/agent-provider'
import type {
  LocatedSession,
  TranscriptChange,
  TranscriptIndex,
  TranscriptSummary,
  HistoryRead
} from '../ports/agent-session-data'
import type { SessionPreferences } from '../ports/claude-data'
import type { ProviderRegistry } from '../providers'
import { sessionParts } from './session-parts'

function hasSummaryContent(summary: TranscriptSummary): boolean {
  return Object.values(summary).some((value) => value !== undefined)
}

function mergeTranscriptIndexes(primary: TranscriptIndex, extras: readonly TranscriptIndex[]): TranscriptIndex {
  const all = [primary, ...extras]
  return {
    async canReadSingle(sessionId) {
      for (const index of all) {
        if (await index.canReadSingle(sessionId).catch(() => false)) return true
      }
      return false
    },
    async summaryOf(sessionId, options) {
      for (const index of all) {
        const summary = await index.summaryOf(sessionId, options).catch((): TranscriptSummary => ({}))
        if (hasSummaryContent(summary)) return summary
      }
      return {}
    },
    modifiedAt(sessionId) {
      let latest: number | undefined
      for (const index of all) {
        const value = index.modifiedAt(sessionId)
        if (value !== undefined) latest = latest === undefined ? value : Math.max(latest, value)
      }
      return latest
    },
    subagentsOf: (ids) => primary.subagentsOf(ids),
    startedSessionsOf: (ids) => primary.startedSessionsOf(ids),
    launchedFrom: (ids) => primary.launchedFrom(ids),
    clearedFrom: (sessionId) => primary.clearedFrom(sessionId),
    neighboursOf(sessionIds) {
      const seen = new Set<SessionId>()
      for (const index of all) {
        for (const id of index.neighboursOf(sessionIds)) seen.add(id)
      }
      return [...seen]
    },
    /** Der erste Verlauf mit Einträgen. Sonst, was am meisten sagt: Ein fehlendes Transkript zählt am wenigsten. */
    async historyOf(sessionId, authorize) {
      let found = await primary.historyOf(sessionId, authorize)
      for (const index of extras) {
        if ('value' in found ? found.value.length > 0 : found.reason === 'denied') return found
        const read = await index.historyOf(sessionId, authorize).catch((): HistoryRead => ({ reason: 'unreadable' }))
        const says = 'value' in read ? read.value.length > 0 : read.reason === 'denied'
        if (says || ('reason' in found && found.reason === 'missing')) found = read
      }
      return found
    },
    jobOf: (sessionId) => primary.jobOf(sessionId),
    close() {
      for (const index of all) index.close()
    }
  }
}

export function aggregateSessionProviders(
  primary: AgentSessions,
  extras: readonly { sessions?: Pick<AgentSessions, 'listAgents' | 'listSessions' | 'metadata'> | undefined }[]
): AgentSessions {
  const additional = extras.flatMap((provider) => (provider.sessions ? [provider.sessions] : []))
  if (!additional.length) return primary

  return {
    ...primary,
    async listAgents(options?: SessionListingOptions) {
      const [primaryResult, ...extraResults] = await Promise.all([
        primary.listAgents(options),
        ...additional.map((sessions) => sessions.listAgents(options).catch(() => undefined))
      ])
      const okExtras = extraResults.filter((extra): extra is { ok: true; value: ListedAgent[] } => extra?.ok === true)
      if (!primaryResult.ok && okExtras.length === 0) return primaryResult
      const combined = primaryResult.ok ? [...primaryResult.value] : []
      for (const extra of okExtras) combined.push(...extra.value)
      return { ok: true, value: combined }
    },
    async listSessions() {
      const [primaryResult, ...extraResults] = await Promise.all([
        primary.listSessions(),
        ...additional.map((sessions) => sessions.listSessions().catch(() => undefined))
      ])
      const okExtras = extraResults.filter(
        (extra): extra is { ok: true; value: LocatedSession[] } => extra?.ok === true
      )
      if (!primaryResult.ok && okExtras.length === 0) return primaryResult
      const byId = new Map<SessionId, LocatedSession>()
      if (primaryResult.ok) {
        for (const session of primaryResult.value) byId.set(session.sessionId, session)
      }
      for (const extra of okExtras) {
        for (const session of extra.value) {
          if (!byId.has(session.sessionId)) byId.set(session.sessionId, session)
        }
      }
      const merged = [...byId.values()].sort(
        (a, b) => b.lastModified - a.lastModified || b.sessionId.localeCompare(a.sessionId)
      )
      return { ok: true, value: merged }
    },
    historyOf: (index, ...args) => primary.historyOf(index, ...args),
    metadata: {
      ...primary.metadata,
      async getSessionInfo(sessionId) {
        const primaryInfo = await primary.metadata.getSessionInfo(sessionId)
        if (primaryInfo) return primaryInfo
        for (const sessions of additional) {
          const found = await sessions.metadata.getSessionInfo(sessionId).catch(() => undefined)
          if (found) return found
        }
        return undefined
      },
      async watchTranscripts(changed: (change?: TranscriptChange) => void) {
        const [primaryIndex, ...extraIndexes] = await Promise.all([
          primary.metadata.watchTranscripts(changed),
          ...additional.map((sessions) => sessions.metadata.watchTranscripts(changed).catch(() => undefined))
        ])
        return mergeTranscriptIndexes(
          primaryIndex,
          extraIndexes.filter((index): index is TranscriptIndex => index !== undefined)
        )
      }
    }
  }
}

/** Verbindet die Session-Teile des Hauptprozesses mit allen registrierten Anbietern. */
export function composeSessionParts(
  primary: AgentProvider & { sessions: AgentSessions },
  providers: ProviderRegistry,
  preferences: SessionPreferences,
  data: DirectBindings,
  ownership: SessionOwnership
) {
  const aliases = directAliases(data, ownership)
  const extras = providers
    .agents()
    .flatMap(({ id, sessions }) =>
      sessions ? [{ sessions: translatedCatalogue(sessions, aliases.forInstance(id)) }] : []
    )
  const parts = sessionParts(aggregateSessionProviders(primary.sessions, extras), preferences)
  function directTerminalFor(providerId?: string): DirectTerminalSessions | undefined {
    if (!providerId) return
    const terminal = providers.resolve(providerId)?.terminal
    if (terminal?.strategy !== 'direct' || !terminal.sessions) return
    const module = terminal.sessions
    const ids = aliases.forInstance(providerId)
    return {
      ...module,
      instanceId: providerId,
      bind: ids.bind,
      async startCommand(input, cwd, env) {
        const target = providers.targets().find((item) => item.kind === 'terminal' && item.instanceId === providerId)
        if (target) {
          const offer = await providers.offer({
            kind: 'terminal',
            instanceId: target.instanceId,
            ...(input.model && { options: { model: input.model, effort: input.effort } })
          })
          if ('value' in offer) {
            const { model, effort, profile, prompt } = input
            const launched = await terminal.launch(cwd, { model, effort, profile }, prompt, env)
            if ('value' in launched) return { ok: true, value: launched.value }
            if (isCallRefusal(launched.reason)) return { ok: false, failure: refusalFailure(launched.reason) }
            return { ok: false, failure: { kind: 'not-started', message: messages().failures.common.launchDenied } }
          }
          if (isCallRefusal(offer.reason)) return { ok: false, failure: refusalFailure(offer.reason) }
        }
        return { ok: false, failure: { kind: 'invalid-input', message: messages().failures.common.executionDenied } }
      },
      resumeCommand: (id, cwd, env) => module.resumeCommand(ids.remote(id), cwd, env)
    }
  }
  const directTerminalOf = async (sessionId: SessionId) => {
    if (aliases.isAlias(sessionId)) return null
    const provider = aliases.providerOf(sessionId) ?? (await parts.data.getSessionInfo(sessionId))?.providerId
    if (!provider || provider === primary.id) return undefined
    return directTerminalFor(provider) ?? null
  }
  return { ...parts, directTerminalFor, directTerminalOf }
}
