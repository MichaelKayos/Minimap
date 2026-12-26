/**
 * Alles, was die Freigabe dem Handy anbietet: Liste und Verlauf der Sessions, Eingaben, Starts und Pull Requests. Hier
 * laufen die Teile zusammen; jede Eingabe prüft neu, ob das Projekt der Session noch ein Fenster hat.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { RemoteRow, RemoteView } from '../../shared/remote'
import { continuable, inOrder, rowOf } from '../../shared/remote/rows'
import type { RemoteChat } from '../ports/remote-control'
import type { OpenEnvironment } from '../ports/window-registry'
import type { NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import type { IdeaPublisher } from './idea-publisher'
import { remoteAgents } from './agents'
import { remoteIdeas } from './ideas'
import { remoteInbox } from './inbox'
import { folderOf, remoteBranches } from './branches'
import { remoteContinuation } from './continuation'
import { imageModels } from './image-models'
import { goesOn } from './resting'
import { nativeAccess } from './native-chat'
import { projectIds, sessionIds } from './phone-ids'
import { pullLinks } from './pull-links'
import { pullSessionAccess } from './pull-sessions'
import { projectSwitcher } from './projects'
import { remotePulls } from './pulls'
import { remoteReading } from './reading'
import type { NativeItem, RemoteSources } from './sources'
import { remoteStarts } from './starts'
import { terminalAccess } from './terminal'
import { remoteSessions, type RemoteTarget } from './visible-sessions'
import { waitingMessages } from './waiting-messages'

export function directory(
  sessions: NativeSessions,
  sources: RemoteSources,
  publisher: IdeaPublisher,
  current: () => boolean,
  gate?: ContextGate
): RemoteChat {
  const { now } = sources.clock
  const remote = remoteSessions(sessions, sources)
  const reading = remoteReading(sessions, sources, remote)
  const terminal = terminalAccess(sources, (session, environment) => reading.read({ session, environment, open: true }))
  const { idOf, knownId, targetOf, keepOnly } = sessionIds()
  const projects = projectIds(remote, current)
  const readsImages = imageModels(sources.clock)
  const waiting = waitingMessages()
  /** Die Zeile der Session; an einem nativen Chat stehen sein Projekt und, woraus er entstand. */
  function ownRow(target: RemoteTarget): RemoteRow {
    const row = rowOf(idOf(target), target, now())
    if (!target.open || target.session.kind !== 'native') return row
    const projectId = projects.idOf(target.environment.path)
    const origins = (target.origins ?? []).flatMap(({ sessionId, turn }) => {
      const session = knownId({ ...target.session, id: sessionId })
      return session === undefined ? [] : [{ session, ...(turn !== undefined && { turn }) }]
    })
    return { ...row, ...(projectId !== undefined && { projectId }), ...(origins.length && { origins }) }
  }
  /** Die Zeile einer eben begonnenen Session, damit das Handy sie öffnet, ohne auf die Liste zu warten. */
  function begun(environment: OpenEnvironment, sessionId: SessionId): RemoteRow | undefined {
    const session = sessions.overview.list(environment.path).sessions.find(({ id }) => id === sessionId)
    const target = session && remote.chatOf(environment, true, session)
    return target && ownRow(target)
  }
  /** Nur dann darf vom Handy etwas ankommen: Die Freigabe läuft, und das Projekt der Session hat ein Fenster. */
  function writable({ open, environment }: RemoteTarget) {
    return open && current() && remote.isOpen(environment.path)
  }
  /** Die Chats des Projekts, der wievielte jeder ist: Der Speicher behält die Folge, in der sie entstanden. */
  function bornIn(root: AbsolutePath): Map<string, number> {
    const all = sessions.relations(root)
    return new Map('reason' in all ? [] : all.value.map((entry, at) => [entry.conversation.snapshot.sessionId, at]))
  }
  async function list() {
    const forgetMissing = keepOnly()
    const found = await remote.collect()
    if (!current()) return []
    forgetMissing(found)
    const targets = inOrder([...found.values()])
    const linked = await pullsOf(targets)
    if (!current()) return []
    // Erst jede kennen: Eine Zeile nennt andere.
    targets.forEach(idOf)
    const places = new Map(remote.openProjects().map(({ path }) => [path, bornIn(path)]))
    return targets.map((target) => {
      const pull = linked.get(target)
      const nth = target.origins && places.get(target.environment.path)?.get(target.session.id)
      return { ...ownRow(target), ...(nth !== undefined && { nth }), ...(pull && { pull }) }
    })
  }
  /** Die Session, an die eine Eingabe geht, oder warum es sie dafür nicht gibt. */
  function select(id: string, authorized = () => true) {
    const target = targetOf(id)
    if (!target) return { reason: 'gone' } as const
    if (!writable(target)) return { reason: current() ? 'closed' : 'gone' } as const
    const { session, environment } = target
    function valid() {
      const latest = targetOf(id)
      return authorized() && !!latest && writable(latest) && latest.environment.path === environment.path
    }
    if (session.kind !== 'native') return terminal(session, environment, valid)
    const find = () => sessions.find(environment.path, session.id)
    const found = find()
    // Ein Chat im Gesprächsbaum und der einer Idee gehen auch nach ihrem Ende weiter, etwa nach einem Neustart der App.
    const over = (item: NativeItem) => item.snapshot.phase === 'ended' && !goesOn(item)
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
        publisher,
        readsImages,
        waiting,
        held: () => pullSessions.isHeld(target),
        authorized: () => current() && authorized()
      },
      gate
    )
  }
  function readable(id: string) {
    const chosen = select(id)
    return 'reason' in chosen ? undefined : chosen
  }
  function ideaAt({ session, environment }: Pick<RemoteTarget, 'session' | 'environment'>): NativeItem | undefined {
    if (session.kind !== 'native') return
    const found = sessions.find(environment.path, session.id)
    return 'value' in found && found.value.entry.idea ? found.value : undefined
  }
  function ideaOf(id: string): NativeItem | undefined {
    const target = targetOf(id)
    return target && writable(target) ? ideaAt(target) : undefined
  }
  const pulls = remotePulls({
    source: sources.pulls,
    handover: sources.pullHandover,
    async renewed({ root, number }) {
      for (const session of sessions.overview.list(root).sessions) {
        const item = ideaAt({ session, environment: { path: root, name: '' } })
        const pull = item?.entry.idea?.pull
        if (item && pull && pull.number === number) return publisher.renew(item, pull)
      }
      return undefined
    },
    handToAutopilot: (target, work) => pullSessions.handToAutopilot(target, work),
    worked: (target) => pullSessions.worked(target),
    remote,
    current,
    now
  })
  const pullsOf = pullLinks({
    source: () => sources.pullSessions(),
    sessions,
    rowsIn: pulls.rowsIn,
    platform: sources.pathPlatform,
    now
  })
  const pullSessions = pullSessionAccess({
    sources,
    sessions,
    remote,
    targetOf: pulls.targetOf,
    at: pulls.at,
    handedIn: pulls.handedIn,
    idOf,
    projectOf: projects.idOf
  })
  const starts = remoteStarts({
    sessions,
    sources,
    remote,
    projects,
    current,
    gate,
    begun,
    continued: remoteContinuation(sources, remote, targetOf),
    branched: remoteBranches(sessions, sources.promptText, targetOf),
    folderOf: (id) => folderOf(sessions, targetOf(id)),
    besideOf(id) {
      const target = targetOf(id)
      return target && pullSessions.beside(target)
    },
    inPull: pullSessions.startIn
  })
  async function readNow(id: string): Promise<RemoteView | undefined> {
    const target = targetOf(id)
    const view = await (target?.open === false ? reading.read(target) : readable(id)?.read())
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
  return {
    id: 'minimap-app:' + sources.profile,
    current,
    list,
    read,
    async earlier(id, before) {
      const target = targetOf(id)
      const page = target && current() ? await reading.earlier(target, before) : undefined
      // Trennen oder Ausblenden gilt auch, während gelesen wird.
      return current() && targetOf(id) ? page : undefined
    },
    projects: projectSwitcher({ sources, remote, projects, current }),
    starts,
    ideas: remoteIdeas(publisher, ideaOf),
    pulls: {
      available: pulls.available,
      list: pulls.list,
      waiting: pulls.waiting,
      sync: pulls.sync,
      read: pulls.read,
      sessions: pullSessions.list,
      hand: pulls.hand
    },
    inbox: remoteInbox({ source: sources.inboxChats, remote, projects, current, now }),
    agents: remoteAgents({ source: sources.agentProfiles, remote, projects, current }),
    watch(id, changed) {
      const target = targetOf(id)
      if (target) {
        if (target.session.kind === 'native') {
          const found = sessions.find(target.environment.path, target.session.id)
          if ('value' in found) {
            const parts = [
              found.value.subscribe(changed, changed),
              publisher.onChanged(changed),
              waiting.onChanged(changed)
            ]
            return { dispose: () => parts.forEach((part) => part.dispose()) }
          }
        } else {
          const listener = sources.terminals.observeOutput(target.session.id, changed)
          if (listener) return listener
        }
      }
      const native = sessions.overview.onChanged(changed)
      const other = sources.list.onListed(changed)
      return {
        dispose() {
          native.dispose()
          other.dispose()
        }
      }
    },
    async act(input, authorized) {
      const chosen = select(input.id, authorized)
      return 'reason' in chosen ? chosen : chosen.act(input)
    },
    async send(id, prompt, sequence, authorized, mayStart, attached) {
      const target = targetOf(id)
      if (target?.open && (await pullSessions.isHeld(target))) return { reason: 'handed' }
      const chosen = select(id, authorized)
      return 'reason' in chosen ? chosen : chosen.send(prompt, sequence, mayStart, attached)
    }
  }
}
