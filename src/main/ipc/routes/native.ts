import { isClaudeInstance } from '../../../shared/accounts/instance'
import { remoteShares, type RemoteSources } from '../../remote-control'
import { verifyPreview } from '../../sessions'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { LaunchTransfer } from './handoff-terminal'
import { createHandoffs } from '../../sessions'
import { native, type NativeArchiveReply } from '../../../shared/contract/native'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { Disposable } from '../../ports/disposable'
import type { NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { NativeSessions, NativeAutomations } from '../../sessions'
import { createNativeTeam, createNativeMail, startNative } from '../../sessions'
import type { AppRouter } from '../sender'
import type { ChatPreview } from '../../chat-preview'
import type { NativeExtensions } from '../../ports/native-extensions'
import { routeExtensions } from './extensions'
import type { NativeGlance } from './agent-access'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import { chainGates, type ContextGate } from '../../work-contexts'

type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
type ProviderId = NativeSnapshot['providerId']
const missing = { reason: 'missing' } as const

function subscriptions() {
  const listeners = new Map<SessionId, Disposable>()
  function remove(id: SessionId) {
    listeners.get(id)?.dispose()
    listeners.delete(id)
  }
  return {
    listeners,
    remove,
    dispose: () => {
      for (const id of listeners.keys()) remove(id)
    }
  }
}

export function routeNative(
  router: AppRouter,
  sessions: NativeSessions,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  launchTransfer?: LaunchTransfer,
  jobs?: NativeAutomations,
  preview?: ChatPreview,
  extensions?: NativeExtensions,
  remote?: RemoteSources,
  glance?: NativeGlance,
  // Die Prompttexte aus dem einen Dienst, für die Zusammenfassung der Mail (cli-aufrufe/22).
  promptText?: PromptTextOf,
  // Grundkontext (58), dann Wissensquellen (63): verkettet auf einem Auftrag.
  ...gates: ContextGate[]
) {
  const gate = gates.length > 0 ? chainGates(gates) : undefined
  const shares = remoteShares(remote?.host, sessions, remote, gate)
  if (remote?.autoStart)
    void shares.launch().catch((error: unknown) => remote.log.error('remote-control.launch', error))
  const transfers = createHandoffs(sessions)
  const overviews = new WindowPart<Disposable>()
  const team = createNativeTeam(sessions)
  const follows = new WindowPart<ReturnType<typeof subscriptions>>()
  // Nur die Bedienung der Ansicht endet mit dem Abonnement. Der Auftrag bleibt beim Session-Manager.
  const controls = new Map<SessionId, Connection>()
  const observing = (page: Connection, id: SessionId) => controls.has(id) && controls.get(id) !== page
  const rootOf = (page: Connection) => (page.isClosed() ? undefined : registry.environmentOf(page)?.path)
  // Der neue Stand der Post an das Fenster, das die Session bedient, wie es ihn mit `mail` läse (architecture/135).
  const mail = createNativeMail(
    sessions,
    (id) => {
      const page = controls.get(id)
      const root = page && rootOf(page)
      const found = page && root ? sessions.find(root, id) : undefined
      if (!page || !found || !('value' in found)) return
      publish(page, native.mailChanged, { sessionId: id, mail: mail.state(found.value, mailOwner(page, found.value)) })
    },
    promptText
  )
  function mailOwner(page: Connection, item: Item) {
    const scope = scopeOf(page)
    return (id: SessionId) => scope.alive && rootOf(page) === item.entry.environment && !observing(page, id)
  }
  /** Der Blick des Fensters, aus dem die Nachricht kommt, nur für einen Verweis „Bild“; ohne Aufnahme `unavailable`. */
  function glanceFor(page: Connection, draft: { references: readonly { kind: string }[] }) {
    if (!glance || !draft.references.some((ref) => ref.kind === 'glance')) return undefined
    return async () => {
      const shot = await glance(page.id)
      return 'reason' in shot ? ({ reason: 'unavailable' } as const) : shot
    }
  }
  function capabilities(page: Connection, id: ProviderId) {
    const root = rootOf(page)
    const provider = sessions.providerFor(id)
    if (!root || !provider) return missing
    if (!sessions.canProbe(root, id)) return sessions.refusal(root, id)
    return within(page, async () => {
      const result = await provider.capabilities()
      if (!sessions.canProbe(root, id)) return sessions.refusal(root, id)
      if ('reason' in result) return result
      return { value: sessions.permittedOptions(root, id, result.value) }
    })
  }

  const managesLogin = (id: string) => !isClaudeInstance(id)
  let owner: ReturnType<ScopeOf> | undefined
  function access(
    page: Connection,
    id: ProviderId,
    method: 'connection' | 'signIn' | 'signOut' | 'cancelSignIn'
  ): NativeConnection | Promise<NativeConnection> {
    const root = rootOf(page)
    const provider = sessions.providerFor(id)
    if (!root || !provider || (method !== 'connection' && !managesLogin(id)))
      return { state: 'unavailable', subscription: false, reason: 'unsupported' }
    if ((method === 'connection' || method === 'signIn') && !sessions.canProbe(root, id))
      return { state: 'unavailable', subscription: false, ...sessions.refusal(root, id) }
    if (method === 'connection') return provider.connection()
    return changeLogin(page, id, provider, method)
  }
  function changeLogin(
    page: Connection,
    id: ProviderId,
    provider: NativeAgentProvider,
    method: 'signOut' | 'signIn' | 'cancelSignIn'
  ): NativeConnection | Promise<NativeConnection> {
    if (method === 'signOut' && sessions.runningCount(undefined, id))
      return { state: 'unavailable', subscription: false, reason: 'busy' }
    if (method === 'signOut') mail.revokeProvider(id)
    return login(page, provider, method)
  }

  function login(
    page: Connection,
    provider: NativeAgentProvider,
    method: 'signIn' | 'signOut' | 'cancelSignIn'
  ): NativeConnection | Promise<NativeConnection> {
    const scope = scopeOf(page)
    if (owner && owner !== scope) return { state: 'signing-in', subscription: false, reason: 'busy' }
    if (method === 'cancelSignIn' && !owner)
      return { state: 'sign-in-required', subscription: false, reason: 'canceled' }
    if (method !== 'signIn') return provider[method]()
    if (owner) return { state: 'signing-in', subscription: false, reason: 'busy' }
    owner = scope
    const cancel = scope.own({
      dispose: () => {
        if (owner === scope) void provider.cancelSignIn()
      }
    })
    return provider.signIn().finally(() => {
      scope.disown(cancel)
      if (owner === scope) owner = undefined
    })
  }

  async function within<T>(
    page: Connection,
    action: (root: AbsolutePath) => NativeReply<T> | Promise<NativeReply<T>>
  ): Promise<NativeReply<T>> {
    const root = rootOf(page)
    if (!root) return missing
    const scope = scopeOf(page)
    const result = await action(root)
    return scope.alive && rootOf(page) === root ? result : missing
  }

  /** Ein verlorenes Fenster oder eine andere Umgebung meldet die Session als weg. */
  async function shelve(page: Connection, action: (root: AbsolutePath) => NativeArchiveReply) {
    const done = await within(page, (root) => ({ value: action(root) }))
    return 'reason' in done ? { reason: 'gone' as const } : done.value
  }
  function run<T>(page: Connection, id: SessionId, action: (item: Item) => NativeReply<T> | Promise<NativeReply<T>>) {
    return within<T>(page, (root) => {
      const found = sessions.find(root, id)
      return 'reason' in found ? found : action(found.value)
    })
  }

  function write<T>(page: Connection, id: SessionId, action: (item: Item) => NativeReply<T> | Promise<NativeReply<T>>) {
    return run<T>(page, id, (item) => (observing(page, id) ? { reason: 'busy' } : action(item)))
  }
  function gitGuard(page: Connection, item: Item, writing: boolean) {
    const scope = scopeOf(page)
    return () =>
      scope.alive &&
      rootOf(page) === item.entry.environment &&
      !observing(page, item.snapshot.sessionId) &&
      sessions.gitAllowed(item, writing)
  }

  function transferGuard(page: Connection, item: Item) {
    const scope = scopeOf(page)
    return () =>
      scope.alive && rootOf(page) === item.entry.environment && controls.get(item.snapshot.sessionId) === page
  }

  function watch(page: Connection, item: Item) {
    const scope = scopeOf(page)
    const { listeners } = follows.of(scope, subscriptions)
    const { sessionId } = item.snapshot
    if (!controls.has(sessionId)) controls.set(sessionId, page)
    if (!listeners.has(sessionId)) {
      const subscription = item.subscribe(
        (event) => {
          if (scope.alive && rootOf(page) === item.entry.environment) publish(page, native.updated, event)
        },
        (state) => {
          if (scope.alive && rootOf(page) === item.entry.environment) publish(page, native.resynced, state)
        }
      )
      listeners.set(sessionId, {
        dispose() {
          subscription.dispose()
          if (controls.get(sessionId) === page) controls.delete(sessionId)
        }
      })
    }
  }

  function previewGuard(page: Connection, item: Item) {
    const scope = scopeOf(page)
    return (writing: boolean) =>
      scope.alive &&
      rootOf(page) === item.entry.environment &&
      controls.get(item.snapshot.sessionId) === page &&
      sessions.gitAllowed(item, writing)
  }
  const nativeRoutes = router.area(native, {
    remote: (input, page) => (page.isClosed() ? ({ reason: 'unavailable' } as const) : shares.change(input)),
    mail: (id, page) => write(page, id, (item) => mail.state(item, mailOwner(page, item))),
    mailCommand: (input, page) =>
      write(page, input.sessionId, (item) =>
        controls.get(input.sessionId) === page ? mail.command(item, input, mailOwner(page, item)) : missing
      ),
    preview: (input, page) =>
      write(
        page,
        input.sessionId,
        (item) => preview?.request(page, item.entry, input, previewGuard(page, item)) ?? missing
      ),
    verifyPreview: (input, page) =>
      write(page, input.sessionId, (item) => {
        if (!preview) return missing
        const { sessionId, grantId, model } = input
        const allowed = previewGuard(page, item)
        const current = () =>
          allowed(false) &&
          preview.browserGrant(sessionId) === grantId &&
          sessions.permits(
            item.entry.environment,
            { instanceId: item.snapshot.providerId, kind: 'native', profile: 'read-only', model, autonomous: true },
            item.entry.cwd
          )
        return verifyPreview(
          item,
          input,
          (action) => preview.request(page, item.entry, { sessionId, action }, allowed),
          current
        )
      }),
    discover: ({ sessionId, query }, page) => within(page, (root) => sessions.discover(root, sessionId, query)),
    connection: (id, page) => access(page, id, 'connection'),
    signIn: (id, page) => access(page, id, 'signIn'),
    signOut: (id, page) => access(page, id, 'signOut'),
    cancelSignIn: (id, page) => access(page, id, 'cancelSignIn'),
    runtime: (id, page) =>
      within(page, async (root) => {
        if (!sessions.canProbe(root, id)) return sessions.refusal(root, id)
        const report = await sessions.providerFor(id)?.inspectRuntime?.()
        if (!report) return { reason: 'unsupported' as const }
        return sessions.canProbe(root, id) ? { value: report } : sessions.refusal(root, id)
      }),
    capabilities: (id, page) => capabilities(page, id),
    overview: (_, page) => {
      const root = rootOf(page)
      if (!root) return { revision: 0, sessions: [] }
      const scope = scopeOf(page)
      overviews.of(scope, () =>
        sessions.overview.follow(root, (list) => {
          if (scope.alive && rootOf(page) === root) publish(page, native.overviewChanged, list)
        })
      )
      return sessions.overview.list(root)
    },
    rename: ({ sessionId, name }, page) => within(page, (root) => sessions.overview.rename(root, sessionId, name)),
    list: (_, page) => within(page, sessions.list),
    folders: (_, page) => within(page, sessions.folders),
    open: (input, page) => {
      const id = typeof input === 'string' ? input : input.providerId
      const folder = typeof input === 'string' ? undefined : input.folder
      return within(page, (root) => sessions.open(root, folder, id))
    },
    resume: (id, page) =>
      write(page, id, async (item) => {
        const resumed = await item.resume()
        if ('value' in resumed) sessions.revive(item)
        return resumed
      }),
    // Nur dieser Klick bestätigt eine geänderte Anmeldung; kein Lauf ohne Nutzer ruft ihn (mehrere-konten/20, D22).
    acceptLogin: (id, page) =>
      write(page, id, async (item) => {
        const resumed = await item.acceptLogin()
        if ('value' in resumed) sessions.revive(item)
        return resumed
      }),
    start: (input, page) =>
      write(page, input.sessionId, async (item) => {
        const scope = scopeOf(page)
        return startNative(item, input, {
          gate,
          promptText,
          current: () => scope.alive && rootOf(page) === item.entry.environment && !observing(page, input.sessionId),
          glanceOf: (draft) => glanceFor(page, draft)
        })
      }),
    interrupt: (input, page) => write(page, input.sessionId, (item) => item.interrupt(input)),
    // Eine beobachtende Ansicht verdichtet nicht (`write`); lesen darf sie das Protokoll.
    compact: (id, page) => write(page, id, (item) => item.compact()),
    compactAgain: (id, page) => write(page, id, (item) => item.compact(true)),
    compactionDone: (id, page) => write(page, id, (item) => item.compactionDone()),
    compactions: (id, page) => run(page, id, (item) => item.compactions()),
    answer: (input, page) => write(page, input.sessionId, (item) => item.answer(input)),
    allowAll: ({ sessionId, on }, page) => write(page, sessionId, async (item) => item.allowAll(on)),
    close: (id, page) => write(page, id, (item) => item.close()),
    deleteHistory: (id, page) => within(page, (root) => sessions.deleteHistory(root, id)),
    archive: (id, page) => shelve(page, (root) => sessions.archive(root, id)),
    unarchive: (id, page) => shelve(page, (root) => sessions.unarchive(root, id)),
    files: (id, page) => run(page, id, (item) => item.files()),
    inventory: (id, page) => write(page, id, (item) => sessions.inventory(item)),
    folderFacts: (id, page) => run(page, id, (item) => sessions.folderFacts(item)),
    openMemory: (id, page) => run(page, id, (item) => sessions.openMemory(item)),
    automations: (id, page) => write(page, id, (item) => jobs?.list(item) ?? missing),
    automation: (input, page) =>
      write(page, input.sessionId, (item) => {
        const scope = scopeOf(page)
        const live = () => scope.alive && rootOf(page) === item.entry.environment && !observing(page, input.sessionId)
        return jobs?.command(item, input, live) ?? missing
      }),
    skills: (id, page) => write(page, id, (item) => item.skills()),
    folderFiles: (id, page) => within(page, (root) => sessions.folderFiles(root, id)),
    folderSkills: (id, page) => within(page, (root) => sessions.folderSkills(root, id)),
    terminalSource: (id, page) => within(page, (root) => transfers.terminalSource(root, id)),
    saveTransfer: (input, page) =>
      write(page, input.sessionId, (item) => {
        const alive = transferGuard(page, item)
        return alive() ? transfers.remember(item, input, alive) : missing
      }),
    transferInfo: (id, page) => write(page, id, (item) => transfers.info(item)),
    transfer: (input, page) =>
      write(page, input.sessionId, (item) => {
        const launch = launchTransfer ? launchTransfer(page) : undefined
        return transfers.send(item, input, transferGuard(page, item), launch)
      }),
    fork: (input, page) => write(page, input.sessionId, (item) => sessions.fork(item.entry.environment, input)),
    saveDraft: (input, page) =>
      write(page, input.sessionId, (item) => sessions.saveDraft(item.entry.environment, input)),
    saveHistory: (id, page) =>
      run<true>(page, id, (item) =>
        sessions.flushHistory(item.entry.environment) ? { value: true } : { reason: 'storage' }
      ),
    steer: (input, page) => write(page, input.sessionId, (item) => item.steer(input)),
    changes: (input, page) => run(page, input.sessionId, (item) => item.changes(input)),
    team: (id, page) => write(page, id, (item) => team.state(item)),
    teamEvidence: (input, page) => write(page, input.sessionId, (item) => team.evidence(item, input)),
    teamLaunch: (input, page) =>
      write(page, input.sessionId, (item) => {
        const scope = scopeOf(page)
        const alive = (id: SessionId) =>
          scope.alive &&
          rootOf(page) === item.entry.environment &&
          controls.get(input.sessionId) === page &&
          !observing(page, id)
        return team.launch(item, input, alive)
      }),
    changeFile: (input, page) =>
      write(page, input.sessionId, (item) => item.changeFile(input, gitGuard(page, item, true))),
    gitStatus: (input, page) =>
      run(page, input.sessionId, (item) => item.gitStatus(input.base, () => sessions.gitAllowed(item, false))),
    gitAction: (input, page) =>
      write(page, input.sessionId, (item) => item.gitAction(input, gitGuard(page, item, input.action !== 'feedback'))),
    review: ({ sessionId, sequence }, page) => run(page, sessionId, (item) => item.review(sequence)),
    snapshot: (id, page) =>
      run(page, id, (item) => {
        watch(page, item)
        const grants = item.grants().length ? { grants: [...item.grants()] } : {}
        return {
          value: observing(page, id)
            ? { ...item.entry.conversation, ...grants, observing: true as const }
            : { ...item.entry.conversation, ...grants, ...(item.entry.draft ? { draft: item.entry.draft } : {}) }
        }
      }),
    replay: ({ sessionId, after }, page) =>
      run(page, sessionId, (item) => {
        watch(page, item)
        return { value: item.replay(after) }
      }),
    unsubscribe: (id, page) => follows.find(scopeOf(page))?.remove(id)
  })
  const tools = routeExtensions(router, {
    sessions,
    scopeOf,
    rootOf,
    owns: (page, id) => controls.get(id) === page,
    service: extensions
  })
  return {
    dispose() {
      shares.dispose()
      tools.dispose()
      mail.dispose()
      nativeRoutes.dispose()
    }
  }
}
