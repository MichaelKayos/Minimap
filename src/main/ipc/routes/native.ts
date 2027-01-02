import { nativeResumption } from './session-decision'
import { glanceFrom } from './native-glance'
import { nativeAccess } from './native-login'
import { followSessionList } from './session-list-stream'
import { preparedComposers } from './prepared-composers'
import { nativeFollows } from './native-follows'
import { nativeDevices } from './native-devices'
import type { RemoteSources } from '../../device-sessions'
import type { DeviceAdminOf } from './paired-devices'
import type { DeviceAdmin } from '../../remote-control'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { LaunchTransfer } from './handoff-terminal'
import { native, type NativeArchiveReply } from '../../../shared/contract/native'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { publish } from '../../page/publish'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { Disposable } from '../../ports/disposable'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { sessionControl, type NativeSessions, type NativeAutomations } from '../../sessions'
import { createNativeTeam, createNativeMail, nativeStarts, createHandoffs, verifyPreview } from '../../sessions'
import type { AppRouter } from '../sender'
import type { ChatPreview } from '../../chat-preview'
import type { NativeExtensions } from '../../ports/native-extensions'
import { routeExtensions } from './extensions'
import { nativePreflight } from './native-preflight'
import { nativeCommands, windowStartReply } from './native-commands'
import { sendWindowTurn, startWindowChat, type AgentOperationParts, type WindowGlance } from './agent-operations'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import { chainGates, type ContextGate } from '../../work-contexts'

type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
type ProviderId = NativeSnapshot['providerId']
const missing = { reason: 'missing' } as const

export function routeNative(
  router: AppRouter,
  sessions: NativeSessions,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  launchTransfer?: LaunchTransfer,
  jobs?: NativeAutomations,
  preview?: ChatPreview,
  extensions?: NativeExtensions,
  remote?: RemoteSources & {
    askStop?: import('../../quit').Quit['askStop'] | undefined
    operations?: AgentOperationParts
    admin: DeviceAdminOf
    terminalAdmin?: DeviceAdmin | undefined
  },
  glance?: WindowGlance,
  // Die Prompttexte aus dem einen Dienst, für die Zusammenfassung der Mail (cli-aufrufe/22).
  promptText?: PromptTextOf,
  // Grundkontext (58), dann Wissensquellen (63): verkettet auf einem Auftrag.
  ...gates: ContextGate[]
) {
  const gate = gates.length > 0 ? chainGates(gates) : undefined
  const reads = remote?.operations && nativePreflight(remote.operations)
  const commands = remote?.operations && nativeCommands(remote.operations)
  const devices = nativeDevices(sessions, remote, gate)
  const transfers = createHandoffs(sessions)
  const overviews = new WindowPart<Disposable>()
  const team = createNativeTeam(sessions)
  // Nur die Bedienung der Ansicht endet mit dem Abonnement. Der Auftrag bleibt beim Session-Manager.
  const controls = new Map<SessionId, Connection>()
  const observing = (page: Connection, id: SessionId) => controls.has(id) && controls.get(id) !== page
  const rootOf = (page: Connection) => (page.isClosed() ? undefined : registry.environmentOf(page)?.path)
  const { watch, follows } = nativeFollows(scopeOf, rootOf, controls, remote?.operations)
  const prepared = preparedComposers(
    (id) => controls.has(id) || follows.all().some(({ listeners }) => listeners.has(id))
  )
  // Auch eine nur lesende Ansicht erhält ihren eigenen Stand der Post (architecture/135).
  const mail = createNativeMail(
    sessions,
    (id) => {
      for (const { page, listeners } of follows.all()) {
        if (!listeners.has(id)) continue
        const root = rootOf(page)
        const found = root && sessions.find(root, id)
        if (found && 'value' in found)
          publish(page, native.mailChanged, {
            sessionId: id,
            mail: mail.state(found.value, mailOwner(page, found.value))
          })
      }
    },
    promptText
  )
  function mailOwner(page: Connection, item: Item) {
    const scope = scopeOf(page)
    return (id: SessionId) => scope.alive && rootOf(page) === item.entry.environment && !observing(page, id)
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

  const access = nativeAccess(scopeOf, rootOf, sessions, mail)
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
    return run<T>(page, id, (item) => {
      if (observing(page, id)) return { reason: 'busy' }
      if (!controls.has(id) && follows.find(scopeOf(page))?.listeners.has(id)) controls.set(id, page)
      return action(item)
    })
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

  function previewGuard(page: Connection, item: Item) {
    const scope = scopeOf(page)
    return (writing: boolean) =>
      scope.alive &&
      rootOf(page) === item.entry.environment &&
      controls.get(item.snapshot.sessionId) === page &&
      sessions.gitAllowed(item, writing)
  }
  const resume = nativeResumption(sessions, scopeOf, rootOf, observing, remote?.askStop)
  const nativeRoutes = router.area(native, {
    deviceActivity: commands?.activity ?? (async () => ({ reason: 'not-loaded' as const })),
    remote: (input, page) =>
      page.isClosed() || !remote ? ({ reason: 'unavailable' } as const) : devices.change(input, remote.admin(page)),
    mail: (id, page) => run(page, id, (item) => mail.state(item, mailOwner(page, item))),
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
    discover: ({ sessionId, query }, page) =>
      reads
        ? reads.discover(sessionId, query, page)
        : within(page, (root) => sessions.discover(root, sessionId, query)),
    connection: (id, page) => (reads ? reads.connection(id, page) : access(page, id, 'connection')),
    signIn: (id, page) => access(page, id, 'signIn'),
    signOut: (id, page) => access(page, id, 'signOut'),
    cancelSignIn: (id, page) => access(page, id, 'cancelSignIn'),
    runtime: (id, page) =>
      reads
        ? reads.runtime(id, page)
        : within(page, async (root) => {
            if (!sessions.canProbe(root, id)) return sessions.refusal(root, id)
            const report = await sessions.providerFor(id)?.inspectRuntime?.()
            if (!report) return { reason: 'unsupported' as const }
            return sessions.canProbe(root, id) ? { value: report } : sessions.refusal(root, id)
          }),
    capabilities: (id, page) => (reads ? reads.capabilities(id, page) : capabilities(page, id)),
    overview: (_, page) => {
      const root = rootOf(page)
      if (!root) return { revision: 0, sessions: [] }
      const scope = scopeOf(page)
      const operations = remote?.operations
      overviews.of(scope, () =>
        operations
          ? followSessionList(operations, page, true)
          : sessions.overview.follow(root, (list) => {
              if (scope.alive && rootOf(page) === root) publish(page, native.overviewChanged, list)
            })
      )
      return reads ? reads.overview(page) : sessions.overview.list(root)
    },
    rename: ({ sessionId, name }, page) => within(page, (root) => sessions.overview.rename(root, sessionId, name)),
    adoptChats: (_, page) =>
      within(page, (root) => {
        const adopted = sessions.notices.adopt()
        sessions.overview.changed(root)
        return adopted
      }),
    list: (_, page) => (reads ? reads.list(page) : within(page, sessions.list)),
    folders: (_, page) => (reads ? reads.folders(page) : within(page, sessions.folders)),
    open: (input, page) => {
      const id = typeof input === 'string' ? input : input.providerId
      const folder = typeof input === 'string' ? undefined : input.folder
      return within(page, (root) => {
        const scope = scopeOf(page)
        const composer =
          typeof input !== 'string' && 'composer' in input
            ? { composer: input.composer, restore: input.restore, revision: input.revision }
            : undefined
        const open = (signal?: AbortSignal) => {
          const owner = prepared(page, scope, () => !signal?.aborted && rootOf(page) === root)
          const first = composer && { ...composer, owner }
          return nativeStarts.open(sessions, root, folder, id, undefined, undefined, first)
        }
        return remote?.operations
          ? startWindowChat(remote.operations, page, {
              provider: id,
              run: async (target, signal) =>
                target === root && !signal.aborted && rootOf(page) === root ? open(signal) : missing
            })
          : open()
      })
    },
    resume: (input, page) =>
      write(page, typeof input === 'string' ? input : input.sessionId, (item) =>
        resume(page, item, typeof input !== 'string' && input.confirmLost ? 'verify' : 'resume')
      ),
    acceptLogin: (id, page) => write(page, id, (item) => resume(page, item, 'login')),
    start: (input, page) =>
      write(page, input.sessionId, async (item) => {
        const scope = scopeOf(page)
        const options: Parameters<typeof nativeStarts.send>[2] = {
          gate,
          promptText,
          current: () => scope.alive && rootOf(page) === item.entry.environment && !observing(page, input.sessionId),
          glanceOf: glanceFrom(page, glance)
        }
        const run = (signal: AbortSignal) =>
          nativeStarts.send(item, input, { ...options, current: () => !signal.aborted && options.current() })
        const reply = remote?.operations
          ? await sendWindowTurn(remote.operations, page, { draft: input, run })
          : await nativeStarts.send(item, input, options)
        return windowStartReply(reply, input.commandId, item.entry)
      }),
    interrupt: (input, page) =>
      write(page, input.sessionId, (item) =>
        commands ? commands.interrupt(input, page) : item.interrupt(input, 'interactive')
      ),
    // Eine beobachtende Ansicht verdichtet nicht (`write`); lesen darf sie das Protokoll.
    compact: (id, page) => write(page, id, (item) => item.compact()),
    compactAgain: (id, page) => write(page, id, (item) => item.compact(true)),
    compactionDone: (id, page) => write(page, id, (item) => item.compactionDone()),
    compactions: (id, page) => run(page, id, (item) => item.compactions()),
    answer: (input, page) =>
      write(page, input.sessionId, (item) => (commands ? commands.answer(input, page) : item.answer(input))),
    allowAll: ({ sessionId, on }, page) => write(page, sessionId, async (item) => item.allowAll(on)),
    close: (id, page) => write(page, id, (item) => sessionControl.stop('native', item)),
    deleteHistory: (id, page) => within(page, (root) => sessions.deleteHistory(root, id)),
    archive: (id, page) => shelve(page, (root) => sessions.archive(root, id)),
    seen({ sessionId, sequence }, page) {
      const root = remote && rootOf(page)
      const all = root ? sessions.relations(root) : missing
      const chat = 'value' in all && all.value.find((one) => one.conversation.snapshot.sessionId === sessionId)
      if (chat) remote?.reads.mark(chat, sequence)
    },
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
    skills: (id, page) => run(page, id, (item) => item.skills()),
    folderFiles: (id, page) =>
      reads ? reads.folderFiles(id, page) : within(page, (root) => sessions.folderFiles(root, id)),
    folderSkills: (id, page) =>
      reads ? reads.folderSkills(id, page) : within(page, (root) => sessions.folderSkills(root, id)),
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
    fork: (input, page) =>
      write(page, input.sessionId, (item) => nativeStarts.fork(sessions, item.entry.environment, input)),
    composerDraft: ({ composer, change, clear, cancel }, page) => {
      if (cancel)
        return write(page, cancel, async (item) => {
          if (!sessions.belongsToComposer(cancel, composer) || !(await nativeStarts.discard(sessions, item)))
            return { reason: 'busy' as const }
          return { value: null }
        })
      return within(page, (root) => sessions.composerDraft(root, composer, change, clear))
    },
    saveDraft: (input, page) =>
      write(page, input.sessionId, (item) => sessions.saveDraft(item.entry.environment, input)),
    saveHistory: (id, page) =>
      run<true>(page, id, (item) =>
        sessions.flushHistory(item.entry.environment) ? { value: true } : { reason: 'storage' }
      ),
    steer: (input, page) =>
      write(page, input.sessionId, (item) => (commands ? commands.steer(input, page) : item.steer(input))),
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
      run(page, id, async (item) => {
        const ready = await watch(page, item)
        if ('reason' in ready) return ready
        const current = reads ? await reads.snapshot(id, page) : item.entry.conversation
        if (!current) return missing
        const grants = item.grants().length ? { grants: [...item.grants()] } : {}
        return {
          value: observing(page, id)
            ? { ...current, ...grants, observing: true as const }
            : { ...current, ...grants, ...(item.entry.draft ? { draft: item.entry.draft } : {}) }
        }
      }),
    replay: ({ sessionId, after }, page) => run(page, sessionId, (item) => watch(page, item, after)),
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
      devices.dispose()
      tools.dispose()
      mail.dispose()
      nativeRoutes.dispose()
    }
  }
}
