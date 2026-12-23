import type { HandoffRequest } from '../../shared/sessions/native-handoff'
import type { NativeDraftWrite } from '../../shared/sessions/native-draft'
import { independentReview } from './independent-review'
import { randomUUID } from 'node:crypto'
import { is, parse } from 'valibot'
import type { InventoryReader } from '../ports/native-inventory'
import type { FolderFactsReader } from '../ports/native-folder-facts'
import { folderFactsOf } from './native-folder-facts'
import { inventoryProvider, type Inventory } from '../../shared/sessions/native-inventory'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import { nativeSessionId as sessionId } from '../../shared/sessions/native-values'
import type { ProviderUse } from '../../shared/sessions/provider-policy'
import type { NativeCapabilities } from '../../shared/sessions/native-provider'
import { targets } from '../../shared/provider-settings'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { NativeFolders } from '../ports/native-folders'
import type { NativeIndex } from '../ports/native-index'
import type { NativeHistory } from '../ports/native-history'
import type { HistoryQuery, HistoryPage } from '../../shared/sessions/provider-history'
import { nativeOverview } from './native-overview'
import { nativeArchive } from './native-archive'
import { nativeFolderCatalog } from './native-folder-catalog'
import { nativeCheckpoints } from './native-persistence'
import { createSessionOwnership } from '../providers'
import { createNativeConversation, type NativeConversation } from './native-conversation'
import { nativeObservers } from './native-observer'
import type { SessionEventSource } from './session-events'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { newEntry, restored, type NativeEntry, type NativeSeed } from './native-store'

type Current = NativeEntry['conversation']
type Registry = Map<SessionId, NativeConversation>
/** Was nur der Zusammenbau und einzelne Tests mitgeben: Index, Inventar, Ordnerangaben (57), die Quelle `session.*`. */
interface NativeExtras {
  index?: NativeIndex | undefined
  readInventory?: InventoryReader | undefined
  readFolderFacts?: FolderFactsReader | undefined
  sessions?: Pick<SessionEventSource, 'watchNative'> | undefined
  /** Die Texte des Katalogs für die unabhängige Prüfung (cli-aufrufe/16). */
  promptText?: PromptTextOf | undefined
}

export function createNativeSessions(
  store: NativeHistory,
  primary: NativeAgentProvider,
  folders: NativeFolders,
  files?: Pick<EnvironmentFiles, 'readText'> & Partial<Pick<EnvironmentFiles, 'list'>>,
  allows?: (root: string, use: ProviderUse, cwd?: string) => boolean,
  ownership = createSessionOwnership(),
  others: NativeAgentProvider[] = [],
  { index, readInventory, readFolderFacts, sessions, promptText }: NativeExtras = {}
) {
  const observers = nativeObservers()
  const providers = new Map([primary, ...others].map((item) => [item.id, item]))
  const providerFor = (id: NativeSnapshot['providerId']) => providers.get(id)
  function accessFor(instanceId: NativeSnapshot['providerId']) {
    return (root: string, cwd: string, options?: Pick<ProviderUse, 'profile' | 'model'>) =>
      !disposed && (!allows || allows(root, { instanceId, kind: 'native', preview: !options, ...options }, cwd))
  }
  function permittedOptions(root: AbsolutePath, id: NativeSnapshot['providerId'], data: NativeCapabilities) {
    const permitted = accessFor(id)
    const models = data.models.filter(({ id: model }) => permitted(root, root, { model, profile: 'read-only' }))
    const profiles = data.profiles.filter((profile) =>
      models.some(({ id: model }) => permitted(root, root, { model, profile }))
    )
    return { ...data, models, profiles }
  }
  let loaded: NativeReply<Registry> | undefined
  let disposed = false

  const { save, discard, unsaved, ...history } = nativeCheckpoints(write, (root) => overview.changed(root))
  function write(): NativeReply<true> {
    if (!loaded || 'reason' in loaded || disposed) return { reason: 'storage' }
    return store.replace(Array.from(loaded.value.values(), (item) => item.entry))
  }

  // Ein gespeicherter Thread bleibt an seinen Anbieter gebunden. Ohne Adapter
  // bleibt er lesbar, reconnectThread verweigert eine abweichende Anbieter-ID.
  function registry(): NativeReply<Registry> {
    if (loaded) return loaded
    const read = store.load()
    if ('reason' in read) return read
    const value: Registry = new Map()
    for (const entry of read.value)
      value.set(
        entry.conversation.snapshot.sessionId,
        createNativeConversation(
          restored(entry),
          providerFor(entry.conversation.snapshot.providerId) ?? primary,
          save,
          folders,
          overview.changed,
          ownership,
          files,
          index,
          accessFor(entry.conversation.snapshot.providerId),
          observers.notify,
          sessions
        )
      )
    loaded = { value }
    return loaded
  }

  const overview = nativeOverview(
    () => {
      const all = registry()
      return 'reason' in all ? all : { value: Array.from(all.value.values(), (item) => item.entry) }
    },
    save,
    unsaved
  )

  // Was der Anbieter selbst zur Session hält, geht mit ihrem Verlauf (Ollama: der volle Kontext, G10).
  const shelf = nativeArchive(
    registry,
    save,
    (root) => overview.changed(root),
    (id, item) => {
      const { providerId, threadId } = item.entry.conversation.snapshot
      void providerFor(providerId)?.forget?.(id, threadId)
    }
  )

  function list(root: AbsolutePath): NativeReply<NativeSnapshot[]> {
    const entries = relations(root)
    return 'reason' in entries ? entries : { value: entries.value.map((entry) => entry.conversation.snapshot) }
  }
  function relations(root: AbsolutePath): NativeReply<NativeEntry[]> {
    const all = registry()
    if ('reason' in all) return all
    return { value: Array.from(all.value.values(), (item) => item.entry).filter((entry) => entry.environment === root) }
  }

  function find(root: AbsolutePath, id: SessionId): NativeReply<NativeConversation> {
    const all = registry()
    if ('reason' in all) return all
    const found = all.value.get(id)
    return found?.entry.environment === root ? { value: found } : { reason: 'missing' }
  }

  function gitAllowed(item: NativeConversation, writing: boolean) {
    const { environment, cwd } = item.entry
    const instanceId = item.snapshot.providerId
    if (disposed || !providerFor(instanceId)) return false
    return (
      !allows ||
      allows(environment, { instanceId, kind: 'native', git: true, profile: writing ? 'approval' : 'read-only' }, cwd)
    )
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
    const allowed = accessFor(provider.id)
    const permitted = () => allowed(root, item.entry.cwd)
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
    const result = save()
    if ('reason' in result) entry.draft = previous
    else if (previous?.items.length || previous?.plan || previous?.review) overview.changed(root)
    return result
  }

  function claudeIds(): SessionId[] {
    const all = registry()
    if ('reason' in all) return []
    return Array.from(all.value.values())
      .filter((item) => String(item.snapshot.providerId) === targets.background.instanceId)
      .map((item) => item.snapshot.sessionId)
  }
  async function open(root: AbsolutePath, key?: string, providerId = primary.id): Promise<NativeReply<Current>> {
    const provider = providerFor(providerId)
    if (!provider) return { reason: 'unsupported' }
    if (!accessFor(provider.id)(root, root)) return { reason: 'permission-required' }
    const claim = await folders.claim(root, key, false)
    if ('reason' in claim) return claim
    try {
      return await openBound(root, claim.value.path, claim.value.key, provider)
    } finally {
      claim.value.dispose()
    }
  }

  const forgetThread = (provider: NativeAgentProvider, snapshot: NativeSnapshot) =>
    provider.forget?.(snapshot.sessionId, snapshot.threadId)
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
    if (!allowed(root, cwd)) return { reason: 'permission-required' }
    const all = registry()
    if ('reason' in all) return all
    const access = await provider.connection()
    if (access.state !== 'ready') return { reason: access.reason }
    if (seed && seed.accountId !== access.accountId) return { reason: 'wrong-account' }
    if (disposed) return { reason: 'unavailable' }
    if ((seed?.recheck && !(await seed.recheck())) || !allowed(root, cwd)) return { reason: 'permission-required' }
    const id = parse(sessionId, randomUUID())
    const reply = await provider.open({ sessionId: id, accountId: access.accountId, cwd }, (event) =>
      all.value.get(id)?.receive(event)
    )
    if ('reason' in reply) return reply
    const snapshot = reply.value
    const refused = checkBinding(snapshot, id, access.accountId, provider.id, allowed(root, cwd))
    if (refused) {
      await abandon(provider, snapshot)
      return { reason: refused }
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
    const item = createNativeConversation(
      newEntry({ environment: root, cwd, folder, conversation }, !!provider.supportsMail?.(id), seed),
      provider,
      save,
      folders,
      overview.changed,
      ownership,
      files,
      index,
      accessFor(provider.id),
      observers.notify,
      // Still bis `announce`: Scheitert das Speichern unten, kam nie ein Ereignis, auch kein `session.ended`.
      sessions && { watchNative: (origin) => sessions.watchNative(origin, 'announce') }
    )
    if (!item.attach(snapshot)) {
      await abandon(provider, snapshot)
      return { reason: 'busy' }
    }
    all.set(id, item)
    const saved = save()
    if ('reason' in saved) {
      all.delete(id)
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
  function active(root?: AbsolutePath) {
    if (!loaded || 'reason' in loaded) return []
    return [...loaded.value.values()].filter((item) => item.running() && (!root || root === item.entry.environment))
  }
  function runningCount(root?: AbsolutePath, providerId?: NativeSnapshot['providerId']) {
    return active(root).filter((item) => !providerId || item.snapshot.providerId === providerId).length
  }
  async function stop(root?: AbsolutePath) {
    await Promise.allSettled(active(root).map((item) => item.stop()))
  }
  function shutdown() {
    if (runningCount()) return stop()
  }
  function dispose() {
    history.flushHistory()
    disposed = true
    if (loaded && 'value' in loaded) for (const item of loaded.value.values()) item.dispose()
  }
  return {
    name: 'native.stop',
    observe: observers.observe,
    review: independentReview(
      providerFor,
      files,
      (root, use, cwd) => !disposed && !!allows?.(root, use, cwd),
      promptText
    ),
    shutdown,
    stop,
    runningCount,
    ...history,
    canProbe: (root: AbsolutePath, id: NativeSnapshot['providerId']) => !!providerFor(id) && accessFor(id)(root, root),
    ...nativeFolderCatalog(providers, accessFor, files),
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
    ...shelf,
    fork,
    saveDraft,
    open,
    openLinked: openBound,
    claimFolder: folders.claim,
    claimWriter: folders.claimWriter,
    relations,
    permits: (root: AbsolutePath, use: ProviderUse, cwd: AbsolutePath) =>
      !disposed && (!allows || allows(root, use, cwd)),
    saveLinks: () => save(),
    dispose,
    folders: folders.list
  }
}
export type NativeSessions = ReturnType<typeof createNativeSessions>
