/**
 * Die Sessions von Claude über alle eingetragenen Konten (mehrere-konten/03, 04), wie die eines Anbieters: eine Liste,
 * ein Verlauf, ein Satz Aktionen. Jede Session gehört dem Konto, in dessen Ordner sie liegt oder in dem Minimap sie
 * startete; Fortsetzen, Anhängen, Wecken, Beenden, Entfernen, Umbenennen und Archivieren laufen dort. Ist es nicht mehr
 * eingetragen, lehnen sie ab (`account-missing`); auf das erste Konto fällt nichts zurück.
 *
 * Ein Start nennt sein Konto (`account`), ohne Angabe gilt das erste. Wie zwei Sessions mit derselben ID heißen,
 * regelt `account-ids.ts`. Mit nur einem Konto geht jeder Aufruf unverändert an dessen Sessions.
 */
import { FIRST_ACCOUNT } from '../../shared/accounts/account'
import { isFurtherAccount } from '../../shared/accounts/instance'
import { refusalFailure } from '../../shared/cli-calls/refusal'
import type { SessionId } from '../../shared/brands'
import { Failed, failureOf, type Failure } from '../../shared/failure'
import type { ListedAgent } from '../../shared/sessions/provider-io'
import type { LocatedSession, SessionMetadata } from '../ports/agent-session-data'
import type {
  AgentSessions,
  BackgroundTurnControl,
  SessionListingOptions,
  SessionResult
} from '../ports/agent-provider'
import type { SessionPreferences } from '../ports/claude-data'
import type { AccountBindings } from '../ports/session-origins'
import { accountIds } from './account-ids'
import { watchAccountJobs, watchAccountTranscripts, type FurtherAccounts } from './account-watchers'
import type { AccountAgent } from './app-parts'

type AgentOf = (account: string) => Pick<AccountAgent, 'sessions' | 'preferences'> | undefined

/** So viele Konten liest die App höchstens gleichzeitig. */
const PARALLEL = 4

const missing = () => ({ ok: false, failure: refusalFailure('account-missing') }) as const

/** Liest jedes Konto für sich, wenige zugleich; was wirft, gilt als nicht gelesen, mit seinem Fehler. */
async function readEach<T>(accounts: readonly string[], read: (account: string) => Promise<SessionResult<T>>) {
  const results: { account: string; result: SessionResult<T> }[] = []
  for (let at = 0; at < accounts.length; at += PARALLEL) {
    const group = accounts.slice(at, at + PARALLEL)
    const failed = (error: unknown) => ({ ok: false, failure: failureOf(error) }) as const
    const read_ = group.map(async (account) => ({ account, result: await read(account).catch(failed) }))
    results.push(...(await Promise.all(read_)))
  }
  return results
}

/** `firstFolder`: der Ordner des ersten Kontos, nur um zwei gleiche IDs auseinanderzuhalten. */
export function accountSessions(
  first: AgentSessions,
  accounts: FurtherAccounts<Pick<AccountAgent, 'sessions'>>,
  store: AccountBindings,
  firstFolder: () => string = () => FIRST_ACCOUNT.id
): AgentSessions {
  /** Die Konten, deren Sessions die letzte Liste nicht lesen konnte. */
  let unread: readonly string[] = []
  const ids = accountIds(
    store,
    (account) => (isFurtherAccount(account) ? accounts.folderOf(account) : firstFolder()),
    () => unread.length > 0
  )
  /** Die erste Liste mit diesen Konten: Danach steht fest, wem jede ID gehört. */
  let listed: { key: string; done: Promise<unknown> } | undefined

  /** Die Sessions des Kontos; ohne Konto das erste, bei einem entfernten `undefined`. */
  const of = (account: string | undefined) =>
    account && isFurtherAccount(account) ? accounts.agentOf(account)?.sessions : first
  const holding = (id: string) => of(ids.accountOf(id))
  const everyone = () => [FIRST_ACCOUNT.id, ...accounts.ids()]
  const onlyFirst = () => !accounts.ids().length && !ids.renamed()

  /**
   * Mehrere Listen als eine. Fällt ein Konto aus, bleiben die übrigen und `failed` hört es; fallen alle aus oder hört
   * niemand zu, gilt der Fehler: Eine unvollständige Liste sieht nie vollständig aus.
   */
  async function merged<T>(
    read: (sessions: AgentSessions, account: string) => Promise<SessionResult<T[]>>,
    rename: (account: string, item: T) => T,
    failed: ((accounts: string[]) => void) | undefined,
    why?: (account: string, failure: Failure) => void
  ): Promise<SessionResult<T[]>> {
    const results = await readEach(everyone(), async (account) => {
      const sessions = of(account)
      return sessions ? read(sessions, account) : missing()
    })
    // Ein währenddessen entferntes Konto fehlt nicht, es ist weg.
    const present = results.filter(({ account }) => of(account))
    const lost = present.flatMap(({ account, result }) => (result.ok ? [] : { account, result }))
    for (const { account, result } of lost) why?.(account, result.failure)
    failed?.(lost.map(({ account }) => account))
    if (lost.length && (!failed || lost.length === present.length)) return lost[0]?.result ?? missing()
    const value = present.flatMap(({ account, result }) =>
      result.ok ? result.value.map((item) => rename(account, item)) : []
    )
    return { ok: true, value }
  }

  async function listSessions(): Promise<SessionResult<LocatedSession[]>> {
    if (onlyFirst()) {
      unread = []
      return first.listSessions()
    }
    const key = everyone().join()
    const reading = merged<LocatedSession>(
      (sessions) => sessions.listSessions(),
      (account, info) => ({ ...info, sessionId: ids.claim(account, info.sessionId) }),
      (lost) => (unread = lost)
    )
    if (listed?.key !== key) listed = { key, done: reading }
    const all = await reading
    // Wie im SDK: die jüngste zuerst, bei gleicher Zeit nach absteigender ID.
    if (all.ok) all.value.sort((a, b) => b.lastModified - a.lastModified || b.sessionId.localeCompare(a.sessionId))
    return all
  }
  /** Wartet, bis jede ID ihr Konto hat. Wer vorher eine vergäbe, gäbe sie vielleicht dem falschen. */
  async function known(): Promise<void> {
    if (onlyFirst()) return
    if (listed?.key !== everyone().join()) void listSessions()
    await listed?.done
  }

  function claimAgent(account: string, agent: ListedAgent): ListedAgent {
    const sessionId = ids.claim(account, agent.sessionId)
    // Nach `/clear` läuft sie unter neuer ID weiter; auch die gehört dann zum Konto.
    if (isFurtherAccount(account) && agent.attachId && ids.isBound(agent.attachId)) ids.bind(sessionId, account)
    return {
      ...agent,
      sessionId,
      ...(agent.attachId && { attachId: ids.claimAttach(account, agent.attachId) })
    }
  }
  async function listAgents(options?: SessionListingOptions): Promise<SessionResult<ListedAgent[]>> {
    await known()
    if (!onlyFirst()) {
      const heard = options?.onUnreadAccount
      return merged<ListedAgent>(
        (sessions, account) =>
          sessions.listAgents({ ...options, onUnreadable: (count) => options?.onUnreadable?.(count, account) }),
        claimAgent,
        heard && ((lost) => lost.forEach((account) => heard(account))),
        options?.onAccountFailure
      )
    }
    const own = await first.listAgents(options)
    if (own.ok) for (const { sessionId } of own.value) ids.claim(FIRST_ACCOUNT.id, sessionId)
    return own
  }

  const turns = first.backgroundTurns
  const backgroundTurns: BackgroundTurnControl | undefined = turns && {
    resumable: async (sessionId, attachId, cwd) =>
      holding(attachId)?.backgroundTurns?.resumable(ids.remote(sessionId), ids.remoteAttach(attachId), cwd) ?? {
        reason: 'unavailable'
      },
    stop: async (attachId, ...rest) =>
      holding(attachId)?.backgroundTurns?.stop(ids.remoteAttach(attachId), ...rest) ?? { reason: 'unavailable' },
    async resume(sessionId, attachId, ...rest) {
      const account = ids.accountOf(attachId)
      const control = of(account)?.backgroundTurns
      if (!control) return { reason: 'unavailable' }
      const resumed = await control.resume(ids.remote(sessionId), ids.remoteAttach(attachId), ...rest)
      if (!('value' in resumed) || !account) return resumed
      return { value: { ...resumed.value, attachId: ids.claimAttach(account, resumed.value.attachId) } }
    }
  }

  /** Umbenennen und Archivieren im Ordner der Session; ohne ihr Konto geschieht nichts. */
  async function writing(id: SessionId, write: (metadata: SessionMetadata, remote: SessionId) => Promise<void>) {
    await known()
    const metadata = holding(id)?.metadata
    if (!metadata) throw new Failed(refusalFailure('account-missing'))
    return write(metadata, ids.remote(id))
  }

  return {
    ...first,
    ...(backgroundTurns && { backgroundTurns }),
    listAgents,
    listSessions,
    unreadAccounts: () => unread,
    localId: ids.local,
    identified: known,
    noteStarted(attachId, account) {
      if (account && isFurtherAccount(account)) ids.bind(attachId, account)
    },
    accountOf: ids.accountOf,
    async startInBackground(input, ...rest) {
      const sessions = of(input.account)
      if (!sessions) return missing()
      const started = await sessions.startInBackground(input, ...rest)
      if (started.ok && input.account && sessions !== first) ids.bind(started.value.attachId, input.account)
      return started
    },
    async resumeInBackground(sessionId, ...rest) {
      await known()
      const account = ids.accountOf(sessionId)
      const sessions = of(account)
      if (!sessions) return missing()
      const resumed = await sessions.resumeInBackground(ids.remote(sessionId), ...rest)
      if (!resumed.ok || !account) return resumed
      const attachId = ids.claimAttach(account, resumed.value.attachId)
      if (sessions !== first) ids.bind(attachId, account)
      return { ok: true, value: { ...resumed.value, attachId } }
    },
    attachPlace(attachId) {
      const account = ids.accountOf(attachId)
      return { ...(account && { account }), attachId: ids.remoteAttach(attachId) }
    },
    async checkStart(start, sessionId) {
      const sessions = sessionId ? holding(sessionId) : of(start.account)
      return sessions ? sessions.checkStart?.(start) : refusalFailure('account-missing')
    },
    stop: async (attachId, ...rest) => holding(attachId)?.stop(ids.remoteAttach(attachId), ...rest) ?? missing(),
    remove: async (attachId) => holding(attachId)?.remove(ids.remoteAttach(attachId)) ?? missing(),
    metadata: {
      ...first.metadata,
      async getSessionInfo(id) {
        await known()
        const sessions = holding(id)
        const reading = sessions?.metadata.getSessionInfo(ids.remote(id))
        // Fällt ein weiteres Konto aus, darf seine Einzelabfrage nicht die Liste der übrigen mitreißen.
        const info = await (sessions === first ? reading : reading?.catch(() => undefined))
        return info && { ...info, sessionId: id }
      },
      renameSession: (id, title, dir) => writing(id, (own, remote) => own.renameSession(remote, title, dir)),
      archiveSession: (id, dir) => writing(id, (own, remote) => own.archiveSession(remote, dir)),
      watchTranscripts: (changed) => watchAccountTranscripts(first.metadata, accounts, ids, known, changed),
      watchJobs: (changed) => watchAccountJobs(first.metadata, accounts, changed),
      readHostApp: async (pid, id) => holding(id)?.metadata.readHostApp(pid, ids.remote(id)),
      async startedSessionId(attachId, ...rest) {
        const started = await holding(attachId)?.metadata.startedSessionId(ids.remoteAttach(attachId), ...rest)
        return started && ids.claim(ids.accountOf(attachId) ?? FIRST_ACCOUNT.id, started)
      },
      async liveJobAttachId(id) {
        const attachId = await holding(id)?.metadata.liveJobAttachId(ids.remote(id))
        return attachId && ids.claimAttach(ids.accountOf(id) ?? FIRST_ACCOUNT.id, attachId)
      }
    }
  }
}

/** Die Einstellungen von Claude Code für einen Start: aus dem Ordner seines Kontos, ohne Angabe aus dem ersten. */
export function accountPreferences(first: SessionPreferences, agentOf: AgentOf): SessionPreferences {
  const of = (account: string | undefined) =>
    account && isFurtherAccount(account) ? agentOf(account)?.preferences : first
  return {
    settingsVariables: first.settingsVariables,
    bypassDisclaimerAccepted: (account) => of(account)?.bypassDisclaimerAccepted() ?? false,
    claudeDefaults: async (folder, shell, model, account) => of(account)?.claudeDefaults(folder, shell, model) ?? {},
    autoModeHidden: async (folder, shell, account) => of(account)?.autoModeHidden(folder, shell) ?? false
  }
}
