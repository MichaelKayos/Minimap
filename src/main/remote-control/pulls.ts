/**
 * Pull Requests auf dem Handy (remote-control/12): die der offenen Projekte, jeder einmal, auch wenn mehrere
 * Arbeitskopien seines Projekts offen sind. Der Kern kennt keinen Anbieter, nur die Fähigkeiten `pull-request-view` und
 * `pull-request-handover`. Aus
 * Kennungen des Handys werden hier Projekte des Rechners, ohne ihm Pfade zu nennen.
 */
import type { AbsolutePath } from '../../shared/brands'
import { branchRow, pullDetails, pullRow } from '../../shared/remote/pull-rows'
import type { PrGlance } from '../../shared/pull-request-view'
import type { HandoverMove, HandoverRefusal } from '../../shared/pull-request-handover'
import { pullNeedsYou, type RemoteBranch, type RemoteHanded, type RemotePull } from '../../shared/remote/pulls'
import { shortMemory } from '../../shared/util/short-memory'
import type { RemotePulls } from '../ports/remote-control'
import type { PullHandover, PullViews } from './sources'
import type { remoteSessions } from './visible-sessions'

type Listed = Awaited<ReturnType<PullViews['list']>>
type ProjectRow = Awaited<ReturnType<RemotePulls['list']>>['projects'][number]
type Read = Awaited<ReturnType<PullViews['read']>>

interface PullsParts {
  source: () => PullViews | undefined
  handover: () => PullHandover | undefined
  /** Bringt den Entwurf der Idee dahinter auf GitHub auf den letzten Stand, oder nennt, was dem im Weg ist. */
  renewed: (target: PullTarget) => Promise<HandoverRefusal | undefined>
  /** Lässt den Autopiloten daran, wenn hier niemand mehr arbeitet (`pull-sessions.ts`). */
  handToAutopilot: (target: PullTarget, work: () => Promise<RemoteHanded>) => Promise<RemoteHanded>
  /** Ob dort gerade eine Session arbeitet. */
  worked: (target: Pick<PullTarget, 'root' | 'pull'>) => Promise<boolean>
  remote: Pick<ReturnType<typeof remoteSessions>, 'openProjects' | 'isOpen'>
  /** Ob die Freigabe noch läuft. */
  current: () => boolean
  now: () => number
}

export interface PullTarget {
  root: AbsolutePath
  project: string
  /** Die Kennung des Pull Requests auf dem Rechner. */
  pull: string
  number?: number | undefined
}

const unavailable = { reason: 'unavailable' } as const

const LIST_FRESH_MS = 5_000
/** So oft sieht der Rechner nach, solange das Handy das Backlog nicht zeigt; wie für die Autopiloten (ADR 0050). */
const GLANCE_MS = 5 * 60_000
/** Einzelheiten kosten mehrere Aufrufe bei der Plattform. */
const VIEW_FRESH_MS = 30_000
/** Kurz, damit ein neuer Versuch wirklich neu fragt, und lang genug, dass ein wartendes Handy die Antwort noch abholt. */
const PROBLEM_FRESH_MS = 3_000

export function remotePulls(parts: PullsParts) {
  const { source, handover, renewed, handToAutopilot, worked, remote, current, now } = parts
  const ids = new Map<string, string>()
  const targets = new Map<string, PullTarget>()
  const readAfresh = () => ({
    lists: shortMemory<Listed>(() => LIST_FRESH_MS, now),
    views: shortMemory<Read>((read) => {
      const problem = 'value' in read ? read.value.view.problem : read.reason
      return !problem || problem === 'differs' ? VIEW_FRESH_MS : PROBLEM_FRESH_MS
    }, now)
  })
  let memory = readAfresh()
  /** Wann zuletzt jemand Neues holen ließ. */
  let refreshedAt = -Infinity
  /** Der Abgleich, den gerade jemand verlangt; wer auch fragt, wartet auf denselben. */
  let syncing: Promise<object> | undefined
  /** Übergaben, die gerade laufen: Wer erneut fragt, wartet auf dieselbe. */
  const handing = new Map<string, Promise<RemoteHanded>>()

  function idOf(identity: string, target: PullTarget): string {
    const id = ids.get(identity) ?? crypto.randomUUID()
    ids.set(identity, id)
    targets.set(id, target)
    return id
  }

  /** Die Zeile eines Pull Requests, unter der Kennung, die er in jeder Arbeitskopie seines Projekts hat. */
  function rowOf(identity: string, { path, name }: { path: AbsolutePath; name: string }, glance: PrGlance): RemotePull {
    const { id: pull, number } = glance
    const id = idOf(JSON.stringify([identity, pull]), { root: path, project: name, pull, number })
    return pullRow(id, name, glance, now())
  }

  /** Was das Handy unter dieser Kennung sah, solange die Freigabe läuft und das Projekt offen ist. */
  function targetOf(id: string): PullTarget | undefined {
    const target = targets.get(id)
    return target && current() && remote.isOpen(target.root) ? target : undefined
  }

  /** Holt im Hintergrund Neues vom Git-Server und von GitHub; die nächste Liste nennt es. Ein Fehlschlag steht dann dort als Grund. */
  function refresh(): void {
    if (!current()) return
    refreshedAt = now()
    for (const { path } of remote.openProjects())
      void source()
        ?.refresh({ root: path })
        .catch(() => unavailable)
  }

  /** Gleicht jetzt ab und wartet darauf; danach ist die Liste neu gelesen. Was scheiterte, nennt sie selbst. */
  async function syncNow(): Promise<object> {
    const offer = source()
    if (!offer || !current()) return {}
    const roots = remote.openProjects().map(({ path }) => path)
    await Promise.all(roots.map((root) => offer.refresh({ root, now: true }).catch(() => unavailable)))
    memory = readAfresh()
    return {}
  }

  const listAt = (offer: PullViews, root: AbsolutePath): Promise<Listed> =>
    memory.lists(root, () => offer.list({ root }).catch(() => unavailable))

  /** Die Zeilen der Pull Requests in `root`, nach der Kennung auf dem Rechner. */
  async function rowsIn({ path, name }: { path: AbsolutePath; name: string }): Promise<Map<string, RemotePull>> {
    const offer = source()
    const listed = offer && (await listAt(offer, path))
    if (!listed || 'reason' in listed) return new Map()
    const { project, items } = listed.value
    return new Map(items.map((glance) => [glance.id, rowOf(project, { path, name }, glance)]))
  }

  /** Die Pull Requests in `root`, an denen der Autopilot nach dem Stand auf dem Rechner arbeitet oder gleich arbeitet. */
  async function handedIn(root: AbsolutePath): Promise<string[]> {
    const offer = source()
    const listed = offer && (await listAt(offer, root))
    if (!listed || 'reason' in listed) return []
    return listed.value.items
      .filter(({ handover: state }) => state === 'queued' || state === 'running')
      .map(({ id }) => id)
  }

  /** Wie alt der Abgleich eines Projekts ist und was ihm im Weg steht. */
  function projectRow(
    name: string,
    { syncedAt, problem, git }: Extract<Listed, { value: unknown }>['value']
  ): ProjectRow {
    return {
      name,
      ...(syncedAt !== null && { syncedMs: Math.max(0, now() - syncedAt) }),
      ...(problem && { problem }),
      ...(git?.at !== undefined && { fetchedMs: Math.max(0, now() - git.at) }),
      ...(git?.failed && { fetchFailed: true as const })
    }
  }

  async function list(): ReturnType<RemotePulls['list']> {
    const offer = source()
    if (!offer || !current()) return { rows: [], branches: [], projects: [] }
    const read = await Promise.all(
      remote.openProjects().map(async ({ path, name }) => {
        const listed = await listAt(offer, path)
        return { path, name, listed }
      })
    )
    const rows = new Map<string, RemotePull>()
    const unassigned: RemoteBranch[] = []
    const projects = new Map<string, ProjectRow>()
    for (const { path, name, listed } of read) {
      if (!current() || !remote.isOpen(path)) continue
      if ('reason' in listed) {
        projects.set(path, { name, problem: listed.reason })
        continue
      }
      const { project, items, branches = [] } = listed.value
      if (projects.has(project)) continue
      projects.set(project, projectRow(name, listed.value))
      unassigned.push(...branches.map((branch) => branchRow(name, branch, now())))
      for (const glance of items) {
        const row = rowOf(project, { path, name }, glance)
        rows.set(row.id, row)
      }
    }
    return {
      rows: await Promise.all([...rows.values()].map(marked)),
      branches: unassigned,
      projects: [...projects.values()]
    }
  }

  /** Nur bei roter CI zählt, ob schon jemand daran arbeitet; nur dann wird danach gefragt. */
  async function marked(row: RemotePull): Promise<RemotePull> {
    const target = pullNeedsYou(row) && row.handover === undefined ? targetOf(row.id) : undefined
    return target && (await worked(target).catch(() => false)) ? { ...row, worked: true } : row
  }

  /**
   * Fragt `work` mit dem Pull Request. Kommt nichts, kann die Arbeitskopie, an der er hing, inzwischen zu sein: Hat das
   * Projekt noch eine andere offene, dort noch einmal.
   */
  async function at<T>(id: string, work: (target: PullTarget) => Promise<T | undefined>): Promise<T | undefined> {
    const before = targetOf(id)
    const found = before && (await work(before))
    if (found || !targets.has(id)) return found
    await list()
    const now = targetOf(id)
    return now && now.root !== before?.root ? work(now) : undefined
  }

  async function readAt(id: string, target: PullTarget): ReturnType<RemotePulls['read']> {
    const offer = source()
    if (!offer) return
    const { root, pull } = target
    const answer = await memory.views(JSON.stringify([root, pull]), () =>
      offer.read({ root, id: pull }).catch(() => unavailable)
    )
    if (!targetOf(id)) return
    if ('value' in answer) {
      const { glance, view } = answer.value
      return pullDetails(pullRow(id, target.project, glance, now()), view, now())
    }
    const { reason } = answer
    return reason === 'missing' ? undefined : { reason }
  }

  async function handAt(id: string, move: HandoverMove, authorized: () => boolean): Promise<RemoteHanded> {
    const target = targetOf(id)
    if (!target || !authorized()) return { reason: 'missing' }
    if (move === 'take-back') return order(target, move, authorized)
    const waits = move === 'give' ? await renewed(target) : undefined
    return waits ? { reason: waits } : handToAutopilot(target, () => order(target, move, authorized))
  }

  async function order(
    { root, pull }: PullTarget,
    move: HandoverMove,
    authorized: () => boolean
  ): Promise<RemoteHanded> {
    if (!authorized()) return { reason: 'missing' }
    const done = await handover()
      ?.hand({ root, id: pull, move })
      .catch(() => ({ reason: 'uncertain' }) as const)
    memory = readAfresh()
    if (done && 'value' in done) return {}
    return { reason: !done || done.reason === 'unavailable' ? 'github' : done.reason }
  }

  return {
    handedIn,
    hand({ pull, move }: Parameters<RemotePulls['hand']>[0], authorized: () => boolean): Promise<RemoteHanded> {
      const key = pull + move
      const running = handing.get(key)
      if (running) return running
      const work = handAt(pull, move, authorized).finally(() => handing.delete(key))
      handing.set(key, work)
      return work
    },
    rowsIn,
    targetOf,
    at,
    available: () => current() && !!source(),
    sync: () => (syncing ??= syncNow().finally(() => (syncing = undefined))),
    /** Fragt nur, wer die Liste gerade zeigt; daran hängt der Abgleich. */
    list() {
      refresh()
      return list()
    },
    async waiting(): ReturnType<RemotePulls['waiting']> {
      if (now() - refreshedAt >= GLANCE_MS) refresh()
      const { rows } = await list()
      const asks = rows.filter(pullNeedsYou)
      const idsOf = (question: boolean) =>
        asks.filter(({ handover: state }) => (state === 'question') === question).map(({ id }) => id)
      return { pulls: idsOf(true), red: idsOf(false) }
    },
    read: (id: string) => at(id, (target) => readAt(id, target))
  }
}
