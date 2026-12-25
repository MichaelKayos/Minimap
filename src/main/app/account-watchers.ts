/**
 * Die Wächter über die Ordner aller Konten (mehrere-konten/03): je Konto einer, gemeinsam wie einer. Kommt ein Konto
 * zur Laufzeit dazu, beginnt seiner, ohne die übrigen anzuhalten; mit dem Entfernen endet er.
 */
import { FIRST_ACCOUNT } from '../../shared/accounts/account'
import { inTime } from '../../shared/accounts/folder-answer'
import type { SessionId } from '../../shared/brands'
import type { SessionMetadata, TranscriptChange, TranscriptIndex } from '../ports/agent-session-data'
import type { AgentSessions } from '../ports/agent-provider'
import type { Disposable } from '../ports/disposable'
import type { UsageFolder } from '../ports/usage-transcripts'
import type { AccountIds } from './account-ids'
import type { AccountAgent } from './app-parts'

/** Die weiteren Konten, wie sie gerade eingetragen sind. */
export interface FurtherAccounts<Agent> {
  ids(): readonly string[]
  agentOf(id: string): Agent | undefined
  folderOf(id: string): string | undefined
  /** Ein Konto kam dazu oder ging. */
  onChanged(listener: () => void): Disposable
}

/**
 * Die Ordner aller Konten für das Kostenbuch, mit den IDs der App. Erst wenn feststeht, wem jede ID gehört: Sonst zählte
 * der Verbrauch zweier Sessions mit derselben ID zusammen.
 */
export async function usageFoldersOf(
  firstFolder: string,
  accounts: Pick<FurtherAccounts<Pick<AccountAgent, 'sessions' | 'answers'>>, 'ids' | 'folderOf' | 'agentOf'>,
  { localId, identified }: Pick<AgentSessions, 'localId' | 'identified'>
): Promise<UsageFolder[]> {
  await identified?.()
  const named = (account: string, folder: string): UsageFolder => ({
    folder,
    localId: (id) => localId?.(account, id) ?? id
  })
  const further = accounts.ids().map(async (id) => {
    const folder = accounts.folderOf(id)
    if (folder === undefined) return []
    const answers = (await accounts.agentOf(id)?.answers?.()) ?? true
    return [{ ...named(id, folder), ...(!answers && { silent: true as const }) }]
  })
  return [named(FIRST_ACCOUNT.id, firstFolder), ...(await Promise.all(further)).flat()]
}

type Metadata = Pick<SessionMetadata, 'watchTranscripts' | 'watchJobs'>
type Watched = FurtherAccounts<{ sessions: { metadata: Metadata } }>

/** Hält je Konto, was `open` liefert. `changed` meldet jede Änderung der Konten, sobald ihr Wächter steht. */
async function perAccount<Handle extends { close(): void }>(
  first: Promise<Handle>,
  accounts: Watched,
  open: (id: string, metadata: Metadata) => Promise<Handle>,
  changed: () => void
) {
  const handles = new Map<string, Handle>()
  const opening = new Set<string>()
  let closed = false

  async function add(id: string): Promise<void> {
    const agent = accounts.agentOf(id)
    if (!agent || opening.has(id)) return
    opening.add(id)
    // Ohne den Wächter eines Kontos bleiben die übrigen; seine Sessions zeigt weiter der Abgleich.
    const handle = await open(id, agent.sessions.metadata).catch(() => undefined)
    opening.delete(id)
    if (closed || accounts.agentOf(id) !== agent) handle?.close()
    else if (handle) handles.set(id, handle)
  }
  const missing = () => accounts.ids().filter((id) => !handles.has(id))
  const listening = accounts.onChanged(() => {
    for (const [id, handle] of handles) {
      if (id === FIRST_ACCOUNT.id || accounts.agentOf(id)) continue
      handles.delete(id)
      handle.close()
    }
    void Promise.all(missing().map(add)).then(() => {
      if (!closed) changed()
    })
  })
  function close(): void {
    closed = true
    listening.dispose()
    for (const handle of handles.values()) handle.close()
    handles.clear()
  }
  const adding = Promise.all(missing().map(add))
  // Ohne den Wächter des ersten Kontos gibt es keinen gemeinsamen; die übrigen enden dann auch.
  const own = await first.catch((error: unknown) => {
    close()
    throw error
  })
  // Ein schweigendes Konto hält die übrigen nicht auf; steht sein Wächter später doch, gilt es wie neu dazugekommen.
  if (!(await inTime(adding)))
    void adding.then(() => {
      if (!closed) changed()
    })
  handles.set(FIRST_ACCOUNT.id, own)
  return { own, of: (id: string) => handles.get(id), all: () => [...handles], close }
}

export async function watchAccountJobs(first: Metadata, accounts: Watched, changed: () => void) {
  const jobs = await perAccount(first.watchJobs(changed), accounts, (_id, own) => own.watchJobs(changed), changed)
  return { close: jobs.close }
}

/** `listed`: erfüllt, sobald die Listen aller Konten einmal gelesen sind; vorher steht nicht fest, wem eine ID gehört. */
export async function watchAccountTranscripts(
  first: Metadata,
  accounts: Watched,
  ids: AccountIds,
  listed: () => Promise<unknown>,
  changed: (change?: TranscriptChange) => void
): Promise<TranscriptIndex> {
  const heard = (account: string) => (change?: TranscriptChange) => {
    if (!change || (!accounts.ids().length && !ids.renamed())) return changed(change)
    const tell = () => changed({ ...change, sessionId: ids.claim(account, change.sessionId) })
    void listed().then(tell, tell)
  }
  const indexes = await perAccount(
    first.watchTranscripts(heard(FIRST_ACCOUNT.id)),
    accounts,
    (id, own) => own.watchTranscripts(heard(id)),
    changed
  )
  const { own } = indexes
  const accountOf = (id: SessionId) => ids.accountOf(id) ?? FIRST_ACCOUNT.id
  /** Der Index des Kontos; ein entferntes oder noch nicht gelesenes hat keinen. */
  const at = (id: SessionId) => indexes.of(accountOf(id))

  /** Alle IDs einer Session liegen im selben Konto. */
  function together(list: SessionId[]) {
    const [id] = list
    if (id === undefined) return { index: own, account: FIRST_ACCOUNT.id, remotes: [] }
    const account = accountOf(id)
    const remotes = list.filter((other) => accountOf(other) === account).map(ids.remote)
    return { index: indexes.of(account), account, remotes }
  }

  return {
    close: indexes.close,
    canReadSingle: async (id) => (await at(id)?.canReadSingle(ids.remote(id))) ?? false,
    async summaryOf(id, options) {
      const summary = (await at(id)?.summaryOf(ids.remote(id), options)) ?? {}
      const { continuedIn } = summary
      return continuedIn ? { ...summary, continuedIn: ids.local(accountOf(id), continuedIn) } : summary
    },
    modifiedAt: (id) => at(id)?.modifiedAt(ids.remote(id)),
    subagentsOf: async (list) => {
      const { index, remotes } = together(list)
      return index?.subagentsOf(remotes)
    },
    async startedSessionsOf(list) {
      const { index, account, remotes } = together(list)
      const starts = (await index?.startedSessionsOf(remotes)) ?? []
      return starts.map((start) => ({ ...start, attachId: ids.localAttach(account, start.attachId) }))
    },
    async launchedFrom(list) {
      const { index, account, remotes } = together(list)
      const from = await index?.launchedFrom(remotes)
      return from && ids.local(account, from)
    },
    async clearedFrom(id) {
      const from = await at(id)?.clearedFrom(ids.remote(id))
      return from && ids.local(accountOf(id), from)
    },
    neighboursOf(list) {
      return indexes.all().flatMap(([account, index]) => {
        const remotes = list.filter((id) => accountOf(id) === account).map(ids.remote)
        return remotes.length ? index.neighboursOf(remotes).map((id) => ids.claim(account, id)) : []
      })
    },
    historyOf: async (id, authorize) => (await at(id)?.historyOf(ids.remote(id), authorize)) ?? { reason: 'missing' },
    async jobOf(id) {
      const job = await at(id)?.jobOf(ids.remote(id))
      return job && ids.localAttach(accountOf(id), job)
    }
  }
}
