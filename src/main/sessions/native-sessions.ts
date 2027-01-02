import type { NativeExtras } from './native-extras'
import { isClaudeInstance } from '../../shared/accounts/instance'
import { createRunLogs } from './native-run-logs'
import type { HandoffRequest } from '../../shared/sessions/native-handoff'
import type { NativeDraftWrite } from '../../shared/sessions/native-draft'
import { independentReview } from './independent-review'
import { randomUUID } from 'node:crypto'
import { is, parse } from 'valibot'
import { folderFactsOf } from './native-folder-facts'
import { inventoryProvider, type Inventory } from '../../shared/sessions/native-inventory'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import { nativeSessionId as sessionId } from '../../shared/sessions/native-values'
import type { ProviderUse } from '../../shared/sessions/provider-policy'
import { nativeAccess } from './native-access'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { NativeFolders } from '../ports/native-folders'
import type { NativeHistory } from '../ports/native-history'
import type { HistoryQuery, HistoryPage } from '../../shared/sessions/provider-history'
import { availableDecisions } from './native-recovery'
import { fileContent } from './native-context'
import { startNative } from './start-native'
import { nativeOverview } from './native-overview'
import { nativeArchive } from './native-archive'
import { allowingIn, entriesIn, nativeRegister, type Registry } from './native-registry'
import { nativeFolderWork, nativeStop } from './native-folder-work'
import { nativeFolderCatalog } from './native-folder-catalog'
import { nativeCheckpoints } from './native-persistence'
import type { SessionOwnership } from '../providers'
import { createNativeConversation, type NativeConversation } from './native-conversation'
import { nativeObservers } from './native-observer'
import { unattendedChats } from './native-unattended'
import { chatNotices } from './chat-notices'
import { chatRemains } from './chat-remains'
import { createStateSource } from '../page/state-source'
import { newEntry, restored, retainTimings, type NativeEntry, type NativeSeed } from './native-store'

type Current = NativeEntry['conversation']
export function createNativeSessions(
  store: NativeHistory,
  primary: NativeAgentProvider,
  folders: NativeFolders,
  files: (Pick<EnvironmentFiles, 'readText'> & Partial<Pick<EnvironmentFiles, 'list' | 'checkReference'>>) | undefined,
  allows: ((root: string, use: ProviderUse, cwd?: string) => boolean) | undefined,
  ownership: SessionOwnership,
  others: NativeAgentProvider[] = [],
  {
    index,
    readInventory,
    readFolderFacts,
    sessions,
    sessionRegister,
    remains = [],
    promptText,
    laterProvider,
    accountStop
  }: NativeExtras = {}
) {
  const observers = nativeObservers()
  const providers = new Map([primary, ...others].map((item) => [item.id, item]))
  const providerFor = (id: NativeSnapshot['providerId']) => providers.get(id) ?? laterProvider?.(id)
  const allowed: typeof allows = (root, use, cwd) => !disposed && !!allows?.(root, use, cwd)
  const access = nativeAccess(allows, accountStop, () => disposed, providerFor)
  const { accessFor, refusalFor, accessOf, permittedOptions, gitAllowed } = access
  let disposed = false
  const held = nativeRegister(store, { restore: (entry) => restore(entry), isClosed: () => disposed })
  const { registry, active, find, isDeleted, holds } = held
  const unattended = unattendedChats(held.present)
  const deletions = createStateSource()
  store.clearRest(chatRemains({ remains, register: sessionRegister, providerFor }))

  const { save, saveAll, discard, unsaved, ...history } = nativeCheckpoints(write, (root) => overview.changed(root))
  const logs = createRunLogs(find, save, relations)
  observers.observe(logs.observe)
  function write(entry: NativeEntry): NativeReply<true> {
    return held.write(entry, () => retainTimings(entry, logs.enabled()))
  }
  /** Nimmt schon aus dem Register genommene Chats auch aus dem Speicher, alle zusammen oder keinen. */
  function remove(items: readonly NativeConversation[]): NativeReply<true> {
    if (disposed) return { reason: 'storage' }
    const gone = items.map(({ snapshot }) => snapshot)
    const threads = gone.map(({ sessionId: id, providerId, threadId }) => [id, { providerId, threadId }] as const)
    const ids = gone.map(({ sessionId }) => sessionId)
    const removed = store.remove(ids, Object.fromEntries(threads))
    if ('reason' in removed) return removed
    for (const { entry } of items) discard(entry)
    deletions.emit()
    return removed
  }

  const conversationOf = (...args: Parameters<typeof createNativeConversation>) =>
    overview.tracked(unattended.follow(createNativeConversation(...args)))
  // Ein gespeicherter Thread bleibt an seinen Anbieter gebunden. Ohne Adapter
  // bleibt er lesbar, reconnectThread verweigert eine abweichende Anbieter-ID.
  const restore = (entry: NativeEntry): NativeConversation =>
    conversationOf(
      entry.conversation.snapshot.phase === 'active' &&
        entry.conversation.snapshot.pending.length &&
        providerFor(entry.conversation.snapshot.providerId)?.recover
        ? entry
        : restored(entry),
      providerFor(entry.conversation.snapshot.providerId) ?? primary,
      save,
      folders,
      overview.changed,
      ownership,
      files,
      index,
      accessOf(entry.conversation.snapshot.providerId),
      observers.notify,
      sessions
    )
  const notices = chatNotices(store)
  const overview = nativeOverview(
    () => entriesIn(registry()),
    (entry) => save(entry),
    unsaved,
    sessionRegister,
    notices.of
  )

  const forgetThread = (provider: NativeAgentProvider | undefined, snapshot: NativeSnapshot) =>
    provider?.forget?.(snapshot.sessionId, snapshot.threadId)
  const changed = (root: AbsolutePath) => overview.changed(root)
  const shelf = nativeArchive(registry, ({ entry }) => save(entry), remove, changed)

  function list(root: AbsolutePath): NativeReply<NativeSnapshot[]> {
    const entries = relations(root)
    return 'reason' in entries ? entries : { value: entries.value.map((entry) => entry.conversation.snapshot) }
  }
  function relations(root: AbsolutePath): NativeReply<NativeEntry[]> {
    const all = registry()
    if ('reason' in all) return all
    return { value: Array.from(all.value.values(), (item) => item.entry).filter((entry) => entry.environment === root) }
  }

  async function inventory(item: NativeConversation): Promise<NativeReply<Inventory>> {
    const id = item.snapshot.providerId
    if (!readInventory || !is(inventoryProvider, id) || !providerFor(id)) return { reason: 'unsupported' }
    const { environment, folder, cwd } = item.entry
    const allowed = () => accessFor(id)(environment, cwd)
    if (!allowed()) return { reason: 'permission-required' }
    const lease = await folders.claim(environment, folder, false)
    if ('reason' in lease) return lease
    try {
      if (lease.value.path !== cwd) return { reason: 'missing-folder' }
      const value = await readInventory(id, cwd)
      if (value.provider !== id) return { reason: 'wrong-session' }
      return allowed() ? { value } : { reason: 'permission-required' }
    } catch {
      return { reason: 'unavailable' }
    } finally {
      lease.value.dispose()
    }
  }
  async function discover(root: AbsolutePath, id: SessionId, query: HistoryQuery): Promise<NativeReply<HistoryPage>> {
    const found = find(root, id)
    if ('reason' in found) return found
    const item = found.value
    const provider = providerFor(item.snapshot.providerId)
    if (!provider?.discover) return { reason: 'unsupported' }
    const permitted = () => accessFor(provider.id)(root, item.entry.cwd)
    if (!permitted()) return { reason: 'permission-required' }
    const all = registry()
    if ('reason' in all) return all
    const known = new Set<string>()
    for (const entry of all.value.values()) {
      const state = entry.snapshot
      if (state.providerId === provider.id && state.accountId === item.snapshot.accountId) known.add(state.threadId)
    }
    const reply = await provider.discover(id, query, known)
    return permitted() ? reply : { reason: 'permission-required' }
  }

  function saveDraft(root: AbsolutePath, input: NativeDraftWrite): NativeReply<true> {
    const found = find(root, input.sessionId)
    if ('reason' in found) return found
    const { entry } = found.value
    if ((entry.draft?.revision ?? null) !== input.previous) return { reason: 'busy' }
    const previous = entry.draft
    entry.draft = input.draft
    const result = save(entry)
    if ('reason' in result) entry.draft = previous
    else if (previous?.items.length || previous?.plan || previous?.review) overview.changed(root)
    return result
  }

  /** `localId`: der Name einer Session in der App, wenn zwei Konten dieselbe ID haben (mehrere-konten/03). */
  function claudeIds(localId: (account: string, id: SessionId) => SessionId = (_account, id) => id): SessionId[] {
    const all = registry()
    if ('reason' in all) return []
    return Array.from(all.value.values())
      .filter((item) => isClaudeInstance(item.snapshot.providerId))
      .map(({ snapshot }) => localId(snapshot.providerId, snapshot.sessionId))
  }
  async function open(root: AbsolutePath, key?: string, providerId = primary.id): Promise<NativeReply<Current>> {
    const provider = providerFor(providerId)
    if (!provider) return { reason: 'unsupported' }
    if (!accessFor(provider.id)(root, root)) return refusalFor(provider.id)(root, root)
    const claim = await folders.claim(root, key, false)
    if ('reason' in claim) return claim
    try {
      return await openBound(root, claim.value.path, claim.value.key, provider)
    } finally {
      claim.value.dispose()
    }
  }

  /** Ein geöffnetes Gespräch, das nie eine Session wurde: Was der Anbieter dazu schrieb, geht mit (G10). */
  async function abandon(provider: NativeAgentProvider, snapshot: NativeSnapshot) {
    await provider.close(snapshot.sessionId)
    await forgetThread(provider, snapshot)
  }

  async function openBound(
    root: AbsolutePath,
    cwd: AbsolutePath,
    folder: string,
    provider: NativeAgentProvider,
    seed?: NativeSeed
  ): Promise<NativeReply<Current>> {
    const check = accessFor(provider.id)
    const allowed = (root: AbsolutePath, cwd: AbsolutePath) =>
      check(root, cwd) && (!seed?.permitted || seed.permitted())
    if (!allowed(root, cwd)) return refusalFor(provider.id)(root, cwd)
    const all = registry()
    if ('reason' in all) return all
    const access = await provider.connection()
    if (access.state !== 'ready') return { reason: access.reason }
    if (seed && seed.accountId !== access.accountId) return { reason: 'wrong-account' }
    if (disposed) return { reason: 'unavailable' }
    if ((seed?.recheck && !(await seed.recheck())) || !allowed(root, cwd)) return refusalFor(provider.id)(root, cwd)
    const id = parse(sessionId, randomUUID())
    const reply = await provider.open({ sessionId: id, accountId: access.accountId, cwd }, (event) =>
      all.value.get(id)?.receive(event)
    )
    if ('reason' in reply) return reply
    const snapshot = reply.value
    const refused = checkBinding(snapshot, id, access.accountId, provider.id, allowed(root, cwd))
    if (refused) {
      await abandon(provider, snapshot)
      return refused === 'permission-required' ? refusalFor(provider.id)(root, cwd) : { reason: refused }
    }
    return register(all.value, snapshot, root, cwd, folder, provider, seed)
  }

  function checkBinding(
    snapshot: NativeSnapshot,
    id: SessionId,
    account: NativeSnapshot['accountId'],
    providerId: NativeSnapshot['providerId'],
    permitted: boolean
  ): 'wrong-session' | 'permission-required' | undefined {
    if (!permitted) return 'permission-required'
    if (disposed || snapshot.accountId !== account || snapshot.sessionId !== id || snapshot.providerId !== providerId)
      return 'wrong-session'
    return undefined
  }

  async function register(
    all: Registry,
    snapshot: NativeSnapshot,
    root: AbsolutePath,
    cwd: AbsolutePath,
    folder: string,
    provider: NativeAgentProvider,
    seed?: NativeSeed
  ): Promise<NativeReply<Current>> {
    const id = snapshot.sessionId
    const conversation: Current = { snapshot, history: [] }
    const item = conversationOf(
      newEntry({ environment: root, cwd, folder, conversation }, !!provider.supportsMail?.(id), seed),
      provider,
      save,
      folders,
      overview.changed,
      ownership,
      files,
      index,
      accessOf(provider.id),
      observers.notify,
      // Still bis `announce`: Scheitert das Speichern unten, kam nie ein Ereignis, auch kein `session.ended`.
      sessions && { watchNative: (origin) => sessions.watchNative(origin, 'announce') }
    )
    if (!item.attach(snapshot)) {
      await abandon(provider, snapshot)
      return { reason: 'busy' }
    }
    all.set(id, item)
    const saved = save(item.entry)
    if ('reason' in saved) {
      all.delete(id)
      // Sofort: Das Schließen dauert, und inzwischen versuchte es die Sicherung noch einmal.
      discard(item.entry)
      await item.close()
      await forgetThread(provider, snapshot)
      discard(item.entry)
      item.dispose()
      return saved
    }
    item.announce()
    overview.changed(root)
    return { value: conversation }
  }

  async function fork(
    root: AbsolutePath,
    input: {
      sessionId: SessionId
      commandId: string
      sequence: number
      text: string
      name: string
      folder?: HandoffRequest['folder'] | undefined
    }
  ): Promise<NativeReply<Current>> {
    const source = find(root, input.sessionId)
    if ('reason' in source) return source
    const { snapshot, entry } = source.value
    if (source.value.running() || snapshot.sequence !== input.sequence) return { reason: 'busy' }
    if (!entry.conversation.history.some((turn) => turn.commandId === input.commandId))
      return { reason: 'invalid-input' }
    const provider = providerFor(snapshot.providerId)
    if (!provider) return { reason: 'unsupported' }
    const lease = await folders.claim(root, input.folder?.key ?? entry.folder, false)
    if ('reason' in lease) return lease
    try {
      if (lease.value.path !== (input.folder?.path ?? entry.cwd)) return { reason: 'missing-folder' }
      return await openBound(root, lease.value.path, lease.value.key, provider, {
        permitted: () => !source.value.running() && source.value.snapshot.sequence === input.sequence,
        parentLink: { kind: 'fork', id: randomUUID(), sessionId: input.sessionId },
        accountId: snapshot.accountId,
        text: input.text,
        name: input.name
      })
    } finally {
      lease.value.dispose()
    }
  }
  function runningCount(root?: AbsolutePath, providerId?: NativeSnapshot['providerId']) {
    return active(root).filter((item) => !providerId || item.snapshot.providerId === providerId).length
  }
  const stop = nativeStop(active)
  function shutdown() {
    return runningCount() ? stop().then(logs.flush) : logs.flush()
  }
  function dispose() {
    history.dispose()
    disposed = true
    for (const item of held.present()) item.dispose()
  }
  return {
    name: 'native.stop',
    availableDecisions,
    fileContent,
    async sendTurn(
      root: AbsolutePath,
      draft: Parameters<typeof startNative>[1],
      options: Parameters<typeof startNative>[2]
    ) {
      const found = find(root, draft.sessionId)
      return 'reason' in found ? found : startNative(found.value, draft, options)
    },
    observe: observers.observe,
    review: independentReview(providerFor, files, allowed, promptText, sessionRegister),
    shutdown,
    stop,
    runningCount,
    ...unattended.commands,
    ...history,
    refusal: (root: AbsolutePath, id: NativeSnapshot['providerId'], cwd = root) => refusalFor(id)(root, cwd),
    canProbe: (root: AbsolutePath, id: NativeSnapshot['providerId'], options?: Pick<ProviderUse, 'existing'>) =>
      !!providerFor(id) && accessFor(id)(root, root, options),
    ...nativeFolderCatalog(providerFor, () => [...providers.values()], accessFor, files),
    overview,
    providerFor,
    mailProviders: Array.from(providers.values()),
    permittedOptions,
    claudeIds,
    list,
    discover,
    inventory,
    ...folderFactsOf(readFolderFacts),
    gitAllowed,
    find,
    isDeleted,
    /** Nach jedem Löschen; was dazugehört, verschwindet kurz danach. */
    onDeleted: (listener: () => void) => deletions.on(listener),
    holds,
    allowing: () => allowingIn(registry()),
    ...shelf,
    inFolders: nativeFolderWork(
      registry,
      { saveAll: (items) => saveAll(items.map((item) => item.entry)), remove },
      changed,
      { list: folders.list, restore },
      notices.mayHideIn
    ),
    fork,
    saveDraft,
    open,
    openLinked: openBound,
    claimFolder: folders.claim,
    claimWriter: folders.claimWriter,
    relations,
    retainRunLogs: logs.retainRunLogs,
    logBusy: logs.busy,
    permits: (root: AbsolutePath, use: ProviderUse, cwd: AbsolutePath) =>
      !disposed && (!allows || allows(root, use, cwd)),
    /** Warum das Konto im Projekt nicht gilt, sonst nichts (mehrere-konten/23). */
    accountStop: (root: AbsolutePath, id: NativeSnapshot['providerId'], cwd: AbsolutePath) =>
      accountStop?.(root, id, cwd),
    /** Sichert die Chats, an deren Einträgen andere etwas änderten. */
    saveLinks: (...entries: NativeEntry[]) => saveAll(entries),
    notices,
    dispose,
    folders: folders.list
  }
}
export type NativeSessions = ReturnType<typeof createNativeSessions>
