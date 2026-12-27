/**
 * Die Einträge von `sessions` der Erweiterungs-API (session-ereignisse/07, Q12–Q17): CLI-Sessions aus der Liste der
 * Umgebung und native Sessions aus ihrem Register, beide mit `kind` und `provider` wie in `session.*`.
 *
 * - Die Umgebung einer nativen Session ist die ihres Eintrags im Register, wie `environment` in `session.*` (Q12).
 * - Der Status folgt der Zusammenfassung der App (`nativeOverview`); ohne festgestellten Status `unknown` (Q13).
 * - Eine native Kennung steht einmal da, als native, auch wenn `claude agents` sie listet (Q11).
 * - Sessions einer Erweiterung (`ownSessions`) fehlen (Q16), ebenso archivierte native (Q17; heute archiviert die
 *   Zusammenfassung keine native Session, der Filter ist eine Vorsorge). CLI-Einträge führen archivierte wie bisher.
 * - `lastRun` trägt nur das Ergebnis und bei `failed` das Wort aus `nativeReason`, keinen Inhalt (Q15, ADR 0027).
 */
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { ExtensionSession } from '../../../shared/contract/extension-api'
import type { Session } from '../../../shared/session'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { NativeSessions, Sessions } from '../../sessions'

/** Woher die Einträge kommen: die Liste der Umgebung, das Register der nativen Sessions, die der Erweiterungen. */
export type ExtensionSessionSources = Pick<Sessions, 'environmentList'> & {
  native?: { overview: Pick<NativeSessions['overview'], 'list'>; list: NativeSessions['list'] } | undefined
  ownSessions?: (() => Promise<ReadonlySet<SessionId>>) | undefined
}

type LastRun = NonNullable<NativeSnapshot['lastRun']>

/** Der Status als Wort der API; ohne festgestellten Status `unknown`. */
const statusOf = (session: Pick<Session, 'status'>): ExtensionSession['status'] => session.status ?? 'unknown'
const titleOf = ({ title }: Pick<Session, 'title'>) => (title === undefined ? {} : { title })

function lastRunOf({ result }: LastRun): NonNullable<Extract<ExtensionSession, { kind: 'native' }>['lastRun']> {
  return result.kind === 'failed' ? { result: 'failed', reason: result.reason } : { result: result.kind }
}

function nativeSessionsOf(native: ExtensionSessionSources['native'], environment: AbsolutePath): ExtensionSession[] {
  if (!native) return []
  const snapshots: NativeReply<NativeSnapshot[]> = native.list(environment)
  const byId = new Map('value' in snapshots ? snapshots.value.map((state) => [state.sessionId, state]) : [])
  return native.overview
    .list(environment)
    .sessions.filter((session) => !session.archived)
    .flatMap((session) => {
      const state = byId.get(session.id)
      if (!state) return []
      return [
        {
          id: session.id,
          kind: 'native' as const,
          provider: String(state.providerId),
          status: statusOf(session),
          ...titleOf(session),
          ...(state.lastRun && { lastRun: lastRunOf(state.lastRun) })
        }
      ]
    })
}

export async function extensionSessions(
  sources: ExtensionSessionSources,
  environment: AbsolutePath
): Promise<ExtensionSession[]> {
  const [{ sessions }, own] = await Promise.all([
    sources.environmentList(environment),
    sources.ownSessions?.() ?? new Set<SessionId>()
  ])
  const native = nativeSessionsOf(sources.native, environment)
  const nativeIds = new Set(native.map(({ id }) => id))
  const cli = sessions
    .filter((session) => !nativeIds.has(session.id))
    .map((session): ExtensionSession => ({
      id: session.id,
      kind: 'cli' as const,
      provider: 'claude' as const,
      status: statusOf(session),
      ...titleOf(session)
    }))
  return [...cli, ...native].filter(({ id }) => !own.has(id))
}
