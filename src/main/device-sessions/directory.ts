/**
 * Alles, was die Freigabe dem Handy anbietet: Liste und Verlauf der Sessions, Eingaben, Starts und Pull Requests. Hier
 * laufen die Teile zusammen; jede Eingabe prüft neu, ob das Projekt der Session noch ein Fenster hat.
 */
import { resolve } from 'node:path'
import type { SessionId } from '../../shared/brands'
import type { RemoteAction, RemoteReceipt, RemoteView } from '../../shared/remote'
import { continuable } from '../../shared/remote/rows'
import type { DeviceMessage, DeviceOrder, DeviceWriter } from '../ports/device-orders'
import type { Disposable } from '../ports/disposable'
import { remoteProfileId, type PairedDevice, type RemoteChat } from '../ports/remote-control'
import type { NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import type { IdeaPublisher } from './idea-publisher'
import { remoteAbouts } from './about'
import { remoteAgents } from './agents'
import { holdsAnswer } from './answer-hold'
import { linkedChats } from './chat-links'
import { chatReferences } from './chat-references'
import { connectedChats } from './connected'
import { chatPublisher } from './chat-publisher'
import { remoteIdeas } from './ideas'
import { remoteInbox } from './inbox'
import { remoteArrivals } from './arrivals'
import { folderOf, remoteBranches } from './branches'
import { remoteContinuation } from './continuation'
import { remoteFavorites } from './favorites'
import { groupAccess } from './groups'
import { agentSessions } from './agent-sessions'
import { remoteOrder } from './order'
import { controlsOf, deviceOf } from './order-right'
import { imageModels } from './image-models'
import { inputKind } from './input-kind'
import { goesOn, type GoesOn } from './resting'
import { fileFinder } from './file-finder'
import { remoteMentions } from './mentions'
import { messageQueue } from './message-queue'
import { nativeAccess } from './native-chat'
import { knownChats, phoneNames, projectIds, sessionIds } from './phone-ids'
import { chatWork } from './chat-work'
import { pullLinks } from './pull-links'
import { pullSessionAccess } from './pull-sessions'
import { projectSwitcher } from './projects'
import { decoratedHistory } from './decorated-history'
import { remotePages } from './pages'
import { questionsForDevice } from './questions'
import { pullFeatures } from './pull-features'
import { remotePulls } from './pulls'
import { createPullBackend } from './pull-backend'
import { terminalService } from './screen'
import { remoteReading } from './reading'
import { projectReferences } from './references'
import { sessionRows } from './rows'
import type { NativeItem, RemoteSources } from './sources'
import { remoteStarts } from './starts'
import { openRootOf, remoteSessions, type RemoteTarget } from './visible-sessions'
import { wokenStart } from './woken-start'
import { chatWakes, type Wakes } from './wakes'
import type { BesideGate } from './ways'

/** Eine laufende Freigabe: ohne Token sieht und tut sie nichts; `known` liest vorab, welche Sessions es gibt. */
export type SharedChat = RemoteChat &
  Disposable & {
    /** Das Wecken, solange die Freigabe läuft und dieses Projekt offen ist. */
    wakesOf(root: string): Wakes | undefined
    answerHold: ReturnType<typeof holdsAnswer>
    known(): Promise<unknown>
  }

export function directory(
  sessions: NativeSessions,
  sources: RemoteSources,
  publisher: IdeaPublisher,
  current: () => boolean,
  gate?: ContextGate,
  stopped?: AbortSignal
): SharedChat {
  const { now } = sources.clock
  const waiting = messageQueue(sources)
  /** Auch ein beendeter Chat, dem eine Nachricht fehlt, bleibt stehen, bis der Nutzer über sie entscheidet. */
  const stays: GoesOn = (item) =>
    waiting.isOpen(item) || questions.isAwaiting(item.snapshot.sessionId) || goesOn(item, sources.wakes)
  const remote = remoteSessions(sessions, sources, stays)
  const reading = remoteReading(sessions, sources, remote, stays)
  const nameOf = phoneNames(sources.phoneKey.read())
  const { idOf, idForPull, knownId, targetOf, keepOnly, checked } = sessionIds(nameOf)
  const projects = projectIds(remote, current, nameOf)
  const readsImages = imageModels(sources.clock)
  const arrivals = remoteArrivals()
  const links = linkedChats(sessions, sources)
  const finder = fileFinder(sources.mentions.files)
  const mentions = remoteMentions({
    ...{ places: sources.mentions, finder, idOf, now },
    projectRoot: (id) => projects.projectOf(id)?.path,
    collect: async () => (await remote.collect()).values()
  })
  sources.shared?.(() => (current() ? { messageWaits: waiting.any } : undefined))
  const sessionOf = (id: string) => targetOf(id)?.session
  const favorites = remoteFavorites(sources.favorites, sessionOf, current)
  const groups = groupAccess(sources.groups, sessionOf, current)
  const order = remoteOrder(sources.order, sessionOf, current)
  const owners = agentSessions({ sources, targetOf, allowed: remote.allowed, isOpen: remote.isOpen, current })
  const chatsOf = knownChats(sessions, knownId)
  const kind = inputKind({ sources, remote, targetOf, writable })
  const terminal = terminalService(sources, targetOf)
  /** Nur dann darf vom Handy etwas ankommen: Die Freigabe läuft, und das Projekt der Session hat ein Fenster. */
  function writable({ open, environment }: RemoteTarget) {
    return open && current() && remote.isOpen(environment.path)
  }
  function chatAt({ session, environment }: Pick<RemoteTarget, 'session' | 'environment'>): NativeItem | undefined {
    if (session.kind !== 'native') return
    const found = sessions.find(environment.path, session.id)
    return 'value' in found ? found.value : undefined
  }
  function chatOf(id: string): NativeItem | undefined {
    const target = targetOf(id)
    return target && writable(target) ? chatAt(target) : undefined
  }
  const onlyIdea = (item: NativeItem | undefined) => (item?.entry.idea ? item : undefined)
  const pulls = remotePulls({
    source: sources.pulls,
    handover: sources.pullHandover,
    async renewed({ root, number }) {
      for (const session of sessions.overview.list(root).sessions) {
        const item = chatAt({ session, environment: { path: root, name: '' } })
        const pull = item?.entry.idea?.pull
        if (item && pull && pull.number === number) return publisher.renew(item, pull)
      }
      return undefined
    },
    handToAutopilot: (target, work) => pullSessions.handToAutopilot(target, work),
    chatsOn: (root) => pullSessions.chatsOn(root),
    featuresIn: pullFeatures({
      board: sources.features,
      looseIn: (root) => pullSessions.looseIn(root),
      ...{ remote, chatAt, knownId, now }
    }),
    ...{ own: sources.pullOrder, remote, current, nameOf, now }
  })
  const workOf = chatWork({ source: () => sources.pullSessions(), pulls })
  const pullsOf = pullLinks({
    source: () => sources.pullSessions(),
    sessions,
    rowsIn: pulls.rowsIn,
    platform: sources.pathPlatform,
    now
  })
  const questions = questionsForDevice({
    senders: sources.answerSenders,
    ...{ source: sources.agentQuestions, events: sources.events, current },
    targetOf(id) {
      const target = targetOf(id)
      return target && writable(target) ? target : undefined
    }
  })
  const { list, begun, seen } = sessionRows({
    ...{ sessions, remote, projects, favorites, groups, order, waiting, pullsOf, chatAt, writable, current, now },
    ...{ owners, targetOf, reads: sources.reads, questionsIn: questions.waitingIn },
    ids: { idOf, knownId, keepOnly }
  })
  const references = projectReferences({
    ...{ files: sources.files, repositoryOf: sources.repositoryOf },
    ...{ pullsIn: pulls.rowsIn, now }
  })
  const pages = remotePages({
    ...{ source: sources.agentPages, files: sources.files, events: sources.events },
    ...{ remote, projects, references, current, now },
    linkedTo: async (root, ticket) => chatsOf(root, await sources.links.places.ticketSessions(root, ticket))
  })
  const named = chatReferences({ references, links, sessions, sources })
  const carded = decoratedHistory({ chatAt, knownId, pages, named, text: sources.promptText })
  const pullSessions = pullSessionAccess({
    sources,
    sessions,
    remote,
    targetOf: pulls.targetOf,
    at: pulls.at,
    handedIn: pulls.handedIn,
    idOf: idForPull,
    projectOf: projects.idOf
  })
  const wakes = chatWakes({
    store: sources.wakes,
    sources,
    current,
    find(session) {
      for (const { path } of remote.openProjects()) {
        const found = sessions.find(path, session as SessionId)
        if ('value' in found) return found.value
      }
      return undefined
    },
    waits: waiting.has,
    linksOf: links.known,
    onLinked: sources.links.marks.onSaved,
    controls: (device) => controlsOf(sources, device),
    paired: (device) => !!deviceOf(sources, device),
    starter: wokenStart({ sessions, sources, remote, pullSessions, gate, current })
  })
  const projectsChanged = sessions.overview.onChanged(wakes.sync)
  wakes.sync()
  const starts = remoteStarts({
    ...{ sessions, sources, remote, projects, mentions, current, gate, begun },
    continued: remoteContinuation(sources, remote, targetOf),
    branched: remoteBranches(sessions, sources.promptText, targetOf),
    folderOf: (id) => folderOf(sessions, targetOf(id)),
    besideOf(id) {
      const target = targetOf(id)
      return target && pullSessions.beside(target)
    },
    inPull: pullSessions.startIn
  })

  /** Die Session, an die eine Eingabe geht, oder warum es sie dafür nicht gibt. */
  function select(id: string, authorized = () => true, order?: DeviceOrder) {
    const target = targetOf(id)
    if (!target) return { reason: 'gone' } as const
    if (!writable(target)) return { reason: current() ? 'closed' : 'gone' } as const
    const { session, environment } = target
    const { cwd, worktree } = session
    function valid() {
      const latest = targetOf(id)
      return (
        authorized() &&
        !!latest &&
        writable(latest) &&
        latest.environment.path === environment.path &&
        latest.session.cwd === cwd &&
        latest.session.worktree === worktree
      )
    }
    if (session.kind !== 'native') return { reason: 'unsuited' } as const
    const find = () => sessions.find(environment.path, session.id)
    const found = find()
    // Ein Chat im Gesprächsbaum und der einer Idee gehen auch nach ihrem Ende weiter, etwa nach einem Neustart der App.
    const over = (item: NativeItem) => item.snapshot.phase === 'ended' && !stays(item)
    if ('reason' in found || over(found.value)) return { reason: 'gone' } as const
    return nativeAccess(
      sessions,
      found.value,
      () => {
        if (!valid()) return false
        const latest = find()
        return 'value' in latest && latest.value === found.value && !over(latest.value)
      },
      {
        ...sources,
        ...{ publisher, readsImages, arrivals, waiting, wakes, links, mentions },
        goesOn: stays,
        held: () => pullSessions.isHeld(target),
        order: order && { ...order, valid: () => current() && order.valid(), ...(stopped && { stopped }) },
        pathsAllowed: async () =>
          (await remote.allowed(target)) &&
          found.value.entry.environment === environment.path &&
          found.value.entry.cwd === cwd,
        isCredential: async (path) =>
          (await sources.dataFolder?.credentials(
            resolve(cwd, path),
            { kind: 'device' },
            { projects: [cwd, environment.path] }
          )) === true
      },
      gate
    )
  }
  function readable(id: string, authorized?: () => boolean, order?: DeviceOrder) {
    const chosen = select(id, authorized, order)
    return 'reason' in chosen ? undefined : chosen
  }
  /** Schreibt in einen Chat; dem Autopiloten in seinem Pull Request redet niemand dazwischen. */
  function writer(id: string, authorized: () => boolean, order: DeviceOrder): DeviceWriter | undefined {
    const chat = readable(id, authorized, order)
    const target = targetOf(id)
    if (!chat || !target) return undefined
    const send = async (prompt: string, sequence: number, message: DeviceMessage): Promise<RemoteReceipt> =>
      (await pullSessions.isHeld(target)) ? { reason: 'handed' } : chat.send(prompt, sequence, message)
    // Beginnt oder endet inzwischen ein Lauf, geht dieselbe Nachricht den anderen Weg (remote-control/262).
    const act = async (input: RemoteAction): Promise<RemoteReceipt> =>
      input.decision === 'favorite' || input.decision === 'move' ? { reason: 'unsuited' } : chat.act(input)
    return { send, steer: send, act }
  }
  async function readNow(id: string): Promise<RemoteView | undefined> {
    const target = targetOf(id)
    const view =
      target && (!target.open || target.session.kind !== 'native')
        ? await reading.read(target)
        : await readable(id)?.read()
    if (target && view?.history) view.history = await carded(target, view.history)
    const asked = target?.open && view ? await questions.ofChat(target) : []
    if (view && asked.length) view.questions = asked
    // Wartet eine Frage, ist der Chat nicht frei, und unter ihm steht kein Daumen. Ein laufender Agent arbeitet weiter.
    if (view?.status === 'free' && asked.some(({ state }) => state === 'open')) view.status = 'needs-you'
    if (!target || !view || !continuable(target, view)) return view
    const project = projects.idOf(target.environment.path)
    return project === undefined ? view : { ...view, continueIn: project }
  }
  async function read(id: string) {
    if (!current()) return
    const view = await readNow(id)
    if (view || !targetOf(id)) return current() ? view : undefined
    // Das Projekt kann inzwischen auf- oder zugegangen sein: Die Session behält ihre Kennung.
    await list()
    return current() ? readNow(id) : undefined
  }
  const pullBackend = createPullBackend(pulls, pullSessions, projects, sources.features)
  const backend: Pick<RemoteChat, 'list' | 'read' | 'earlier' | 'watch'> = {
    list,
    read,
    async earlier(id, before) {
      const target = targetOf(id)
      const page = target && current() ? await reading.earlier(target, before) : undefined
      const shown = target && page && (await carded(target, page))
      // Trennen oder Ausblenden gilt auch, während gelesen wird.
      return current() && targetOf(id) ? shown : undefined
    },
    watch(id, changed) {
      const target = targetOf(id)
      const item = target && chatAt(target)
      const parts = item
        ? [
            item.subscribe(changed, changed),
            ...[publisher, waiting, wakes, pages, questions, named].map((own) => own.onChanged(changed))
          ]
        : [
            ...(sources.routines ? [sources.routines.onChanged(changed)] : []),
            sources.list.onListed(changed),
            ...[sessions.overview, favorites, sources.reads, groups, owners, order, waiting, questions].map((own) =>
              own.onChanged(changed)
            )
          ]
      return { dispose: () => parts.forEach((part) => part.dispose()) }
    }
  }
  /** Was am Tor keine Operation ist: Jeder Aufruf geht durch `deviceWays` und prüft Kopplung und Recht selbst. */
  const beside: BesideGate = {
    async image(id, turn, index) {
      const target = targetOf(id)
      const shown = target && current() ? await reading.image(target, turn, index) : undefined
      return current() && targetOf(id) ? shown : undefined
    },
    async find(scope, query) {
      const root = 'session' in scope ? openRootOf(targetOf(scope.session)) : projects.projectOf(scope.project)?.path
      if (!root || !current() || !remote.isOpen(root)) return undefined
      const found = await mentions.find(root, query)
      return current() && remote.isOpen(root) ? found : undefined
    },
    projects: projectSwitcher({ sources, remote, projects, current }),
    groups: groups.access,
    update: () => ({ ...sources.updateNews?.(), chats: sessions.notices.count() }),
    ideas: remoteIdeas(publisher, (id) => onlyIdea(chatOf(id)), chatOf),
    works: chatPublisher({
      sessions,
      port: sources.publishWork,
      find: chatOf,
      workOf: async (id) => {
        const target = targetOf(id)
        return target && workOf(target, await sources.branchOf?.(target.session.cwd))
      },
      // Der Abgleich verknüpft ihn über seinen Branch mit dem Chat.
      created: () => void pulls.sync()
    }),
    abouts: remoteAbouts({
      ...{ sources, targetOf, chatAt, chatsOf, links, sessions, current, now, named: named.ticket },
      agents: { projects, remote, owners, knownId },
      pagesOf: async ({ environment, session }) =>
        (await pages.ofChat(environment, session.id)).flatMap(({ page }) => (page.gone ? [] : [page])),
      workOf
    }),
    pulls: { waiting: pulls.waiting, sync: pulls.sync, readAtOnce: pullBackend.readAtOnce, hand: pulls.hand },
    inbox: remoteInbox({ source: sources.inboxChats, remote, projects, current, now }),
    agents: remoteAgents({ source: sources.agentProfiles, remote, projects, current }),
    pages
  }
  /** Einstellungen eines Chats und der Übersicht, die am Tor keine Operation haben; das Recht prüft `deviceWays`. */
  async function actBeside(
    input: RemoteAction,
    authorized: () => boolean,
    device: () => PairedDevice | undefined
  ): Promise<RemoteReceipt> {
    if (input.decision === 'favorite') return favorites.mark(input, authorized)
    if (input.decision === 'move') return order.move(input, authorized)
    const sender = { id: device()?.id ?? '', valid: authorized, approves: () => !!device()?.control, expired() {} }
    const chosen = select(input.id, authorized, sender)
    return 'reason' in chosen ? chosen : chosen.act(input)
  }
  const chats = connectedChats({
    ...{ current, backend, beside, actBeside, kind },
    id: remoteProfileId(sources.profile),
    gate: sources.deviceGate,
    devices: sources.devices,
    targets: {
      session: (id) => (current() ? targetOf(id)?.environment.path : undefined),
      sessionId: (id) => targetOf(id)?.session.id,
      ...{ answer: questions.answer, assign: owners.assign, seen },
      project: (id) => projects.projectOf(id)?.path,
      hasWindow: (root) => current() && remote.isOpen(root),
      ...{ terminal, starts, writer, routines: sources.routines?.order },
      isTerminal: (id) => targetOf(id)?.session.kind !== 'native',
      allowed: async (type, id) =>
        type === 'session' ? !!(await checked(id, remote.allowed)) : !!(await projects.checked(id)),
      projects: projects.visible
    },
    pulls: { backend: pullBackend, available: pulls.available },
    async isHeld(id) {
      const target = targetOf(id)
      return !!target && pullSessions.isHeld(target)
    },
    canSteer: (id) => !!readable(id)?.canSteer()
  })
  return {
    ...chats,
    wakesOf: (root) => (current() && remote.isOpen(root) ? wakes : undefined),
    known: list,
    answerHold: holdsAnswer({ sessions, remote, isHeld: pullSessions.isHeld, current }),
    dispose() {
      for (const part of [projectsChanged, waiting, wakes, finder]) part.dispose()
    }
  }
}
