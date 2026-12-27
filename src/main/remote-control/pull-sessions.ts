/**
 * Sessions zu einem Pull Request auf dem Handy (remote-control/13): welche laufenden zu ihm gehören, und der Ort und die
 * Verknüpfung für eine neue. Das Handy nennt nur die Kennung des Pull Requests; den Worktree findet hier der Rechner,
 * und kein Pfad geht hinaus. Der Kern kennt keinen Anbieter, nur die Fähigkeit `pull-request-sessions`.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { sameFolder } from '../../shared/path-containment'
import type { RemoteStartRefusal } from '../../shared/remote'
import type { RemotePullSessions } from '../../shared/remote/pulls'
import { shortMemory } from '../../shared/util/short-memory'
import { worksIn } from '../../shared/remote/pull-rows'
import type { Session } from '../../shared/session'
import type { NativeSessions } from '../sessions'
import type { PullSessions, RemoteSources } from './sources'
import type { PullTarget, remotePulls } from './pulls'
import type { remoteSessions, RemoteTarget } from './visible-sessions'

type Place = Awaited<ReturnType<PullSessions['place']>>
type Folders = Awaited<ReturnType<NativeSessions['folders']>> | typeof unavailable

interface PullSessionsParts {
  sources: Pick<RemoteSources, 'pullSessions' | 'pathPlatform' | 'clock'>
  sessions: Pick<NativeSessions, 'folders'>
  remote: Pick<ReturnType<typeof remoteSessions>, 'collect'>
  /** Der Pull Request, den der Rechner unter dieser Kennung zeigte; nur solange sein Projekt offen ist. */
  targetOf: (id: string) => PullTarget | undefined
  /** Fragt mit ihm; ging seine Arbeitskopie zu, in einer anderen offenen. */
  at: ReturnType<typeof remotePulls>['at']
  /** Die Kennung, unter der das Handy eine Session kennt. */
  idOf: (target: RemoteTarget) => string
  /** Die Kennung des Projekts für einen Start. */
  projectOf: (root: AbsolutePath) => string | undefined
}

/** Der Ordner einer Session, die in einem Pull Request beginnt, und ihre Verknüpfung mit ihm. */
export interface PullStart {
  find(): Promise<{ value: string } | RemoteStartRefusal>
  /** `false`: Die Verknüpfung gelang nicht. */
  link(session: SessionId): Promise<boolean>
}

const unavailable = { reason: 'unavailable' } as const
/** Die Seite fragt bei jeder Änderung einer Session nach; der Ort eines Pull Requests und die Worktrees ändern sich selten. */
const PLACE_FRESH_MS = 5_000

export function pullSessionAccess(parts: PullSessionsParts) {
  const { sources, sessions, remote, targetOf, at, idOf, projectOf } = parts
  const platform = sources.pathPlatform
  const { now } = sources.clock
  const source = () => sources.pullSessions()
  const places = shortMemory<Place>(() => PLACE_FRESH_MS, now)
  /** Je Projekt: Jedes Lesen der Ordner liest auch alle Sessions neu, wegen der Belegung. Ein Fehlschlag gilt nicht weiter. */
  const folders = shortMemory<Folders>((read) => ('value' in read ? PLACE_FRESH_MS : 0), now)
  const placeOf = async ({ root, pull }: PullTarget): Promise<Place> =>
    (await source()
      ?.place({ root, id: pull })
      .catch(() => unavailable)) ?? unavailable

  async function listAt(id: string, target: PullTarget): Promise<RemotePullSessions | undefined> {
    const [place, listed, found] = await Promise.all([
      places(JSON.stringify([target.root, target.pull]), () => placeOf(target)),
      folders(target.root, () => sessions.folders(target.root).catch(() => unavailable)),
      remote.collect()
    ])
    if (!targetOf(id) || !source()) return
    if ('reason' in place) return place.reason === 'missing' ? undefined : { sessions: [] }
    const known = 'value' in listed ? listed.value : []
    // Nur ein Ordner, den der Rechner selbst als Worktree dieses Projekts kennt.
    const { worktree } = place.value
    const tree = worktree === null ? undefined : known.find(({ path }) => sameFolder(path, worktree, platform))?.path
    const linked = new Set(place.value.sessions)
    const belongs = (session: Session) =>
      [session.id, ...(session.replaces ?? [])].some((one) => linked.has(one)) ||
      (tree !== undefined && worksIn(session, tree, known, platform))
    const startIn = tree === undefined ? undefined : projectOf(target.root)
    return {
      sessions: [...found.values()].filter(({ session }) => belongs(session)).map(idOf),
      worktree: tree !== undefined,
      ...(startIn !== undefined && { startIn })
    }
  }

  return {
    /** Die laufenden Sessions des Pull Requests, von denen, die das Handy ohnehin sieht, und ob dort eine beginnen kann. */
    list: (id: string) => at(id, (target) => listAt(id, target)),
    /** Für einen Start im Projekt `root`; der Ort wird erst gefragt, wenn er gebraucht wird, und dann frisch. */
    startIn(id: string, root: AbsolutePath): PullStart {
      const target = targetOf(id)
      return {
        async find() {
          if (!target || !targetOf(id)) return { reason: 'no-pull' }
          if (target.root !== root) return { reason: 'changed' }
          const place = await placeOf(target)
          if ('reason' in place) {
            const gone = place.reason === 'missing' || !source()
            return { reason: gone ? 'no-pull' : 'worktree' }
          }
          const { worktree } = place.value
          return worktree === null ? { reason: 'no-worktree' } : { value: worktree }
        },
        async link(session) {
          const linked = target && (await source()?.link({ root: target.root, id: target.pull, session }))
          return !!linked && 'value' in linked
        }
      }
    }
  }
}
