/**
 * Sessions zu einem Pull Request auf dem Handy (remote-control/13): welche laufenden zu ihm gehören, und der Ort und die
 * Verknüpfung für eine neue. Das Handy nennt nur die Kennung des Pull Requests; den Worktree findet hier der Rechner,
 * und kein Pfad geht hinaus. Der Kern kennt keinen Anbieter, nur die Fähigkeit `pull-request-sessions`.
 *
 * Fragt der Autopilot (remote-control/25), beginnt die Session mit der Antwort. Damit nie zwei in denselben Branch
 * schreiben, beginnt hier nichts, solange er den Pull Request hat und nicht wartet, und er macht erst weiter, wenn hier
 * niemand mehr arbeitet und alles auf GitHub liegt.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { gitFolder } from '../../shared/git/worktrees'
import { sameFolder } from '../../shared/path-containment'
import { composeAnswer } from '../../shared/prompts/idea'
import type { HandoverRefusal } from '../../shared/pull-request-handover'
import type { RemoteStartRefusal } from '../../shared/remote'
import type { RemoteHanded, RemotePullSessions } from '../../shared/remote/pulls'
import { shortMemory } from '../../shared/util/short-memory'
import { worksIn } from '../../shared/remote/pull-rows'
import type { Session } from '../../shared/session'
import type { NativeSessions } from '../sessions'
import type { NewChatWorktree, PullBranch, PullSessions, RemoteSources } from './sources'
import type { PullTarget, remotePulls } from './pulls'
import type { remoteSessions, RemoteTarget } from './visible-sessions'

type Place = Awaited<ReturnType<PullSessions['place']>>
type Folders = Awaited<ReturnType<NativeSessions['folders']>> | typeof unavailable

interface PullSessionsParts {
  sources: Pick<RemoteSources, 'pullSessions' | 'pullHandover' | 'pathPlatform' | 'clock' | 'promptText' | 'branches'>
  sessions: Pick<NativeSessions, 'folders'>
  remote: Pick<ReturnType<typeof remoteSessions>, 'collect'>
  /** Der Pull Request, den der Rechner unter dieser Kennung zeigte; nur solange sein Projekt offen ist. */
  targetOf: (id: string) => PullTarget | undefined
  /** Fragt mit ihm; ging seine Arbeitskopie zu, in einer anderen offenen. */
  at: ReturnType<typeof remotePulls>['at']
  /** Die Pull Requests eines Projekts, die der Autopilot gerade hat. */
  handedIn: ReturnType<typeof remotePulls>['handedIn']
  /** Die Kennung, unter der das Handy eine Session kennt. */
  idOf: (target: RemoteTarget) => string
  /** Die Kennung des Projekts für einen Start. */
  projectOf: (root: AbsolutePath) => string | undefined
}

/** Der Ordner einer Session, die in einem Pull Request beginnt, und ihre Verknüpfung mit ihm. */
export interface PullStart {
  /** `checkout` legt für seinen Branch einen Worktree an, wenn es hier noch keinen gibt. */
  find(
    checkout: (pull: PullBranch) => Promise<NewChatWorktree>
  ): Promise<{ value: string } | (RemoteStartRefusal & { worktree?: string | undefined })>
  /** Die erste Nachricht zu einer Antwort, nur solange der Autopilot noch genau diese Frage stellt. */
  message(answer: string): Promise<{ value: string } | RemoteStartRefusal>
  /** Bis zum Aufruf des Ergebnisses bekommt der Autopilot den Pull Request nicht. */
  hold(): () => void
  /** `false`: Die Verknüpfung gelang nicht. */
  link(session: SessionId): Promise<boolean>
}

/** Ein Zweig im Ordner seines Vorgängers, der zu einem Pull Request gehören kann. */
export interface BesideStart {
  /** Warum dort gerade niemand beginnt. */
  refusal(): Promise<RemoteStartRefusal | undefined>
  /** Bis zum Aufruf des Ergebnisses bekommt der Autopilot in diesem Projekt keinen Pull Request. */
  hold(): () => void
}

const unavailable = { reason: 'unavailable' } as const
const isBusy = ({ session: { status } }: RemoteTarget): boolean => status === 'running' || status === 'needs-you'
/** Die Seite fragt bei jeder Änderung einer Session nach; der Ort eines Pull Requests und die Worktrees ändern sich selten. */
const PLACE_FRESH_MS = 5_000

export function pullSessionAccess(parts: PullSessionsParts) {
  const { sources, sessions, remote, targetOf, at, handedIn, idOf, projectOf } = parts
  const platform = sources.pathPlatform
  const { now } = sources.clock
  const source = () => sources.pullSessions()
  const places = shortMemory<Place>(() => PLACE_FRESH_MS, now)
  /** Je Projekt: Jedes Lesen der Ordner liest auch alle Sessions neu, wegen der Belegung. Ein Fehlschlag gilt nicht weiter. */
  const folders = shortMemory<Folders>((read) => ('value' in read ? PLACE_FRESH_MS : 0), now)
  const placeOf = async ({ root, pull }: Pick<PullTarget, 'root' | 'pull'>): Promise<Place> =>
    (await source()
      ?.place({ root, id: pull })
      .catch(() => unavailable)) ?? unavailable

  /** Pull Requests, zu denen gerade eine Session beginnt, und wie viele. */
  const starting = new Map<string, number>()
  /** Pull Requests, die gerade an den Autopiloten gehen. Von beidem kann je Pull Request nur eines beginnen. */
  const handing = new Map<string, AbsolutePath>()
  /** Projekte, in denen gerade ein Zweig beginnt; zu welchem Pull Request sein Ordner gehört, steht dann noch nicht fest. */
  const branching = new Map<AbsolutePath, number>()
  function count<K>(counts: Map<K, number>, key: K): () => void {
    counts.set(key, (counts.get(key) ?? 0) + 1)
    return () => {
      const left = (counts.get(key) ?? 1) - 1
      if (left) counts.set(key, left)
      else counts.delete(key)
    }
  }
  const keyOf = ({ root, pull }: Pick<PullTarget, 'root' | 'pull'>) => JSON.stringify([root, pull])

  /** Wie weit der Autopilot ist, frisch von GitHub. */
  const askedBy = async ({ root, pull }: PullTarget) =>
    (await sources
      .pullHandover()
      ?.asked({ root, id: pull })
      .catch(() => ({ reason: 'github' }) as const)) ?? ({ reason: 'missing' } as const)

  /** Sein Worktree unter denen, die der Rechner kennt, und die laufenden Sessions, die zu ihm gehören. */
  async function around(place: Extract<Place, { value: unknown }>['value'], listed: Folders) {
    const known = 'value' in listed ? listed.value : []
    // Nur ein Ordner, den der Rechner selbst als Worktree dieses Projekts kennt.
    const { worktree } = place
    const tree = worktree === null ? undefined : known.find(({ path }) => sameFolder(path, worktree, platform))?.path
    const linked = new Set(place.sessions)
    const belongs = (session: Session) =>
      [session.id, ...(session.replaces ?? [])].some((one) => linked.has(one)) ||
      (tree !== undefined && worksIn(session, tree, known, platform))
    return { tree, found: [...(await remote.collect()).values()].filter(({ session }) => belongs(session)) }
  }

  async function listAt(id: string, target: PullTarget): Promise<RemotePullSessions | undefined> {
    const [place, listed] = await Promise.all([
      places(keyOf(target), () => placeOf(target)),
      folders(target.root, () => sessions.folders(target.root).catch(() => unavailable))
    ])
    const near = 'value' in place ? await around(place.value, listed) : undefined
    if (!targetOf(id) || !source()) return
    if (!near) return 'reason' in place && place.reason === 'missing' ? undefined : { sessions: [] }
    const { tree, found } = near
    const startIn = tree !== undefined || fetchable(place) ? projectOf(target.root) : undefined
    return {
      sessions: found.map(idOf),
      worktree: tree !== undefined,
      ...(startIn !== undefined && { startIn })
    }
  }

  /** Ob sich sein Branch von GitHub holen lässt; der Branch eines Forks trägt fremde Arbeit und bleibt draußen. */
  const fetchable = (place: Place): boolean =>
    'value' in place &&
    place.value.worktree === null &&
    place.value.branch !== null &&
    !place.value.fork &&
    !!sources.branches

  /** Ein Worktree für den Branch, den es hier noch nicht gibt. */
  async function checkedOut(
    root: AbsolutePath,
    place: Place,
    checkout: Parameters<PullStart['find']>[0],
    /** Er muss alles vom Server haben, weil die Session dorthin schreibt. */
    whole: boolean
  ) {
    const branch = 'value' in place && fetchable(place) ? place.value.branch : null
    if (branch === null) return { reason: 'no-worktree' as const }
    const start = await sources.branches?.start(root, branch)
    if (!start) return { reason: 'github' as const }
    if (whole && start.apart) return { reason: 'diverged' as const }
    const made = await checkout({ branch, head: start.head, ...(start.existing && { existing: true }) })
    if ('path' in made) return { value: made.path }
    return { reason: made.reason, ...(made.branch !== undefined && { worktree: made.branch }) }
  }

  /** Holt vor dem Schreiben, was der Autopilot inzwischen gepusht hat, nie unter jemandem, der dort arbeitet. */
  async function bringUp(
    root: AbsolutePath,
    worktree: string,
    branch: string
  ): Promise<RemoteStartRefusal | undefined> {
    const listed = await sessions.folders(root)
    const folder = 'value' in listed && listed.value.find(({ path }) => sameFolder(path, worktree, platform))
    if (!folder) return { reason: 'worktree' }
    if (folder.busy) return { reason: 'busy' }
    const advanced = await sources.branches?.advance(gitFolder(folder.path), branch)
    if (advanced) return undefined
    return { reason: advanced === undefined ? 'github' : 'diverged' }
  }

  /** Warum der Autopilot noch nicht daran darf: Hier arbeitet jemand, oder auf GitHub fehlt etwas aus dem Worktree. */
  async function unsettled(target: PullTarget): Promise<HandoverRefusal | undefined> {
    const [place, listed] = await Promise.all([placeOf(target), sessions.folders(target.root).catch(() => unavailable)])
    if ('reason' in place) return place.reason === 'busy' ? 'busy' : 'missing'
    const { tree, found } = await around(place.value, listed)
    if (found.some(isBusy)) return 'busy'
    const { branch } = place.value
    if (tree === undefined || branch === null) return undefined
    const pushed = await sources.branches?.pushed(gitFolder(tree), branch)
    if (pushed) return undefined
    return pushed === undefined ? 'github' : 'unpushed'
  }

  /** Warum hier keine gewöhnliche Session beginnt. Wer an diesem Rechner nicht angemeldet ist, arbeitet ohne GitHub. */
  async function heldByAutopilot(target: PullTarget): Promise<RemoteStartRefusal | undefined> {
    if (target.number === undefined || !sources.pullHandover()) return undefined
    const now = await askedBy(target)
    if ('value' in now) return now.value.handover ? { reason: 'handed' } : undefined
    return now.reason === 'signed-out' ? undefined : { reason: now.reason === 'missing' ? 'no-pull' : 'github' }
  }

  /** Ob die Session zu einem Pull Request gehört, den der Autopilot gerade hat. */
  async function isHeld({ session, environment: { path: root } }: RemoteTarget): Promise<boolean> {
    const pulls = await handedIn(root)
    if (!pulls.length) return false
    const listed = await folders(root, () => sessions.folders(root).catch(() => unavailable))
    const held = await Promise.all(
      pulls.map(async (pull) => {
        const place = await places(keyOf({ root, pull }), () => placeOf({ root, pull }))
        return (
          'value' in place && (await around(place.value, listed)).found.some((one) => one.session.id === session.id)
        )
      })
    )
    return held.includes(true)
  }

  return {
    /** Ob an dem Pull Request gerade eine Session arbeitet oder auf dich wartet. */
    async worked(target: Pick<PullTarget, 'root' | 'pull'>): Promise<boolean> {
      const [place, listed] = await Promise.all([
        places(keyOf(target), () => placeOf(target)),
        folders(target.root, () => sessions.folders(target.root).catch(() => unavailable))
      ])
      return 'value' in place && (await around(place.value, listed)).found.some(isBusy)
    },
    /** Führt `work` aus, wenn hier niemand mehr arbeitet und alles auf GitHub liegt; solange beginnt hier keine Session. */
    async handToAutopilot(target: PullTarget, work: () => Promise<RemoteHanded>): Promise<RemoteHanded> {
      const key = keyOf(target)
      if (starting.has(key) || handing.has(key) || branching.has(target.root)) return { reason: 'busy' }
      handing.set(key, target.root)
      try {
        const reason = await unsettled(target)
        return reason ? { reason } : await work()
      } finally {
        handing.delete(key)
      }
    },
    isHeld,
    /** Für einen Zweig neben dieser Session. */
    beside(target: RemoteTarget): BesideStart {
      const root = target.environment.path
      let late = false
      return {
        async refusal() {
          if (late) return { reason: 'busy' }
          return (await isHeld(target)) ? { reason: 'handed' } : undefined
        },
        hold() {
          late = [...handing.values()].includes(root)
          return count(branching, root)
        }
      }
    },
    /** Die laufenden Sessions des Pull Requests, von denen, die das Handy ohnehin sieht, und ob dort eine beginnen kann. */
    list: (id: string) => at(id, (target) => listAt(id, target)),
    /** Für einen Start im Projekt `root`; der Ort wird erst gefragt, wenn er gebraucht wird, und dann frisch. */
    startIn(id: string, root: AbsolutePath, question?: string): PullStart {
      const target = targetOf(id)
      /** Der Branch auf GitHub, in den die Antwort gehört. */
      let branch: string | undefined
      /** Als der Start begann, ging der Pull Request gerade an den Autopiloten. */
      let late = false
      function refusal(): RemoteStartRefusal | undefined {
        if (!target || !targetOf(id)) return { reason: 'no-pull' }
        return target.root === root ? undefined : { reason: 'changed' }
      }
      return {
        async message(answer) {
          const refused = refusal()
          if (refused || !target) return refused ?? { reason: 'no-pull' }
          const asked = await askedBy(target)
          if ('reason' in asked) {
            return { reason: asked.reason === 'missing' ? 'no-pull' : 'github' }
          }
          if (asked.value.handover !== 'question' || asked.value.question !== question) return { reason: 'handed' }
          branch = asked.value.branch
          return { value: composeAnswer(answer, asked.value, sources.promptText) }
        },
        hold() {
          if (!target) return () => {}
          const key = keyOf(target)
          late = handing.has(key)
          return count(starting, key)
        },
        async find(checkout) {
          const refused = refusal()
          if (refused || !target) return refused ?? { reason: 'no-pull' }
          if (late) return { reason: 'handed' }
          const held = question === undefined ? await heldByAutopilot(target) : undefined
          if (held) return held
          const place = await placeOf(target)
          if ('reason' in place) {
            const gone = place.reason === 'missing' || !source()
            return { reason: gone ? 'no-pull' : 'worktree' }
          }
          const { worktree } = place.value
          if (worktree === null) return checkedOut(root, place, checkout, branch !== undefined)
          return (branch !== undefined && (await bringUp(root, worktree, branch))) || { value: worktree }
        },
        async link(session) {
          const linked = target && (await source()?.link({ root: target.root, id: target.pull, session }))
          return !!linked && 'value' in linked
        }
      }
    }
  }
}
