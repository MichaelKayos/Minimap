/**
 * Alles, was die Freigabe dem Handy anbietet: Liste und Verlauf der Sessions, Eingaben, Starts und Pull Requests. Hier
 * laufen die Teile zusammen; jede Eingabe prüft neu, ob das Projekt der Session noch ein Fenster hat.
 */
import type { SessionId } from '../../shared/brands'
import type { RemoteRow, RemoteView } from '../../shared/remote'
import { continuable, inOrder, rowOf } from '../../shared/remote/rows'
import type { RemoteChat } from '../ports/remote-control'
import type { OpenEnvironment } from '../ports/window-registry'
import type { NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import { remoteContinuation } from './continuation'
import { nativeAccess } from './native-chat'
import { openProjectIds, sessionIds } from './phone-ids'
import { pullSessionAccess } from './pull-sessions'
import { remotePulls } from './pulls'
import { remoteReading } from './reading'
import type { RemoteSources } from './sources'
import { remoteStarts } from './starts'
import { terminalAccess } from './terminal'
import { remoteSessions, type RemoteTarget } from './visible-sessions'

export function directory(
  sessions: NativeSessions,
  sources: RemoteSources,
  current: () => boolean,
  gate?: ContextGate
): RemoteChat {
  const { now } = sources.clock
  const remote = remoteSessions(sessions, sources)
  const reading = remoteReading(sessions, sources, remote)
  const terminal = terminalAccess(sources, (session, environment) => reading.read({ session, environment, open: true }))
  const { idOf, targetOf, keepOnly } = sessionIds()
  const projects = openProjectIds(remote, current)
  /** Die Zeile einer eben begonnenen Session, damit das Handy sie öffnet, ohne auf die Liste zu warten. */
  function begun(environment: OpenEnvironment, sessionId: SessionId): RemoteRow | undefined {
    const session = sessions.overview.list(environment.path).sessions.find(({ id }) => id === sessionId)
    const target = session && { environment, open: true, session }
    return target && rowOf(idOf(target), target, now())
  }
  /** Nur dann darf vom Handy etwas ankommen: Die Freigabe läuft, und das Projekt der Session hat ein Fenster. */
  function writable({ open, environment }: RemoteTarget) {
    return open && current() && remote.isOpen(environment.path)
  }
  async function list() {
    const forgetMissing = keepOnly()
    const found = await remote.collect()
    if (!current()) return []
    forgetMissing(found)
    return inOrder([...found.values()]).map((target) => rowOf(idOf(target), target, now()))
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
    if ('reason' in found || found.value.snapshot.phase === 'ended') return { reason: 'gone' } as const
    return nativeAccess(
      sessions,
      found.value,
      () => {
        if (!valid()) return false
        const latest = find()
        return 'value' in latest && latest.value === found.value && latest.value.snapshot.phase !== 'ended'
      },
      sources.promptText,
      gate
    )
  }
  function readable(id: string) {
    const chosen = select(id)
    return 'reason' in chosen ? undefined : chosen
  }
  const pulls = remotePulls({ source: sources.pulls, remote, current, now })
  const pullSessions = pullSessionAccess({
    sources,
    sessions,
    remote,
    targetOf: pulls.targetOf,
    at: pulls.at,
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
    starts,
    pulls: { available: pulls.available, list: pulls.list, read: pulls.read, sessions: pullSessions.list },
    watch(id, changed) {
      const target = targetOf(id)
      if (target) {
        if (target.session.kind === 'native') {
          const found = sessions.find(target.environment.path, target.session.id)
          if ('value' in found) return found.value.subscribe(changed, changed)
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
    async send(id, prompt, sequence, authorized) {
      const chosen = select(id, authorized)
      return 'reason' in chosen ? chosen : chosen.send(prompt, sequence)
    }
  }
}
