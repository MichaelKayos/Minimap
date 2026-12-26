/**
 * Zu welchem Pull Request jede Session der Liste gehört (remote-control/35). Die Antwort beruht auf den Branches in Git und
 * kann dauern; die Liste der Sessions wartet darauf höchstens einen Augenblick und zeigt sonst, was zuletzt bekannt war.
 */
import { setTimeout as delay } from 'node:timers/promises'
import type { AbsolutePath } from '../../shared/brands'
import type { PathPlatform } from '../../shared/path-containment'
import { worksIn } from '../../shared/remote/pull-rows'
import type { RemotePull } from '../../shared/remote/pulls'
import type { NativeSessions } from '../sessions'
import type { remotePulls } from './pulls'
import type { PullSessions } from './sources'
import type { RemoteTarget } from './visible-sessions'

interface LinksParts {
  source: () => PullSessions | undefined
  sessions: Pick<NativeSessions, 'folders'>
  rowsIn: ReturnType<typeof remotePulls>['rowsIn']
  platform: PathPlatform
  now: () => number
}
type Environment = RemoteTarget['environment']

/** Was über ein Projekt bekannt ist: wo seine Pull Requests liegen, ihre Zeilen und die Ordner. */
interface Known {
  places: { id: string; worktree: string | null; sessions: string[] }[]
  rows: ReadonlyMap<string, RemotePull>
  folders: { path: string }[]
}

/** So lange gilt eine Antwort. */
const FRESH_MS = 15_000
/** So lange wartet die Liste auf eine neue. */
const WAIT_MS = 300

export function pullLinks({ source, sessions, rowsIn, platform, now }: LinksParts) {
  const held = new Map<
    AbsolutePath,
    { until: number; known?: Known | undefined; reading?: Promise<void> | undefined }
  >()

  async function read(offer: PullSessions, environment: Environment): Promise<Known | undefined> {
    const root = environment.path
    const [places, rows, folders] = await Promise.all([
      offer.places({ root }),
      rowsIn(environment),
      sessions.folders(root)
    ])
    if ('reason' in places || 'reason' in folders) return undefined
    return { places: places.value, rows, folders: folders.value }
  }

  async function knownIn(offer: PullSessions, environment: Environment): Promise<Known | undefined> {
    const entry = held.get(environment.path) ?? { until: 0 }
    held.set(environment.path, entry)
    if (!entry.reading && now() >= entry.until)
      entry.reading = read(offer, environment)
        // Scheitert das Lesen, gilt weiter, was zuletzt bekannt war.
        .then((fresh) => void (entry.known = fresh ?? entry.known))
        .catch(() => undefined)
        .finally(() => {
          entry.until = now() + FRESH_MS
          entry.reading = undefined
        })
    if (entry.reading) await Promise.race([entry.reading, delay(WAIT_MS, undefined, { ref: false })])
    return entry.known
  }

  function pullOf({ session }: RemoteTarget, { places, rows, folders }: Known): RemotePull | undefined {
    const ids: string[] = [session.id, ...(session.replaces ?? [])]
    // Ein Gespräch im Hauptordner gehört nicht zu dem, dessen Branch dort gerade ausgecheckt ist.
    const loose = session.kind === 'native' && !session.worktree
    const place =
      places.find(({ sessions: linked }) => ids.some((id) => linked.includes(id))) ??
      (loose
        ? undefined
        : places.find(({ worktree }) => worktree !== null && worksIn(session, worktree, folders, platform)))
    return place && rows.get(place.id)
  }

  /** Eine Session aus einem geschlossenen Projekt gehört zu keinem. */
  return async (targets: readonly RemoteTarget[]): Promise<Map<RemoteTarget, RemotePull>> => {
    const found = new Map<RemoteTarget, RemotePull>()
    const offer = source()
    if (!offer) return found
    const mine = targets.filter(({ open }) => open)
    const roots = new Map(mine.map(({ environment }) => [environment.path, environment]))
    const known = new Map(
      await Promise.all([...roots].map(async ([root, one]) => [root, await knownIn(offer, one)] as const))
    )
    for (const target of mine) {
      const about = known.get(target.environment.path)
      const pull = about && pullOf(target, about)
      if (pull) found.set(target, pull)
    }
    return found
  }
}
