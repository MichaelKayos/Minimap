/**
 * Der frische Stand vom Git-Server und von GitHub, solange jemand die Liste ansieht (remote-control/19). Er liegt nur im Speicher: Ein
 * Abgleich im Hintergrund sperrt das Projekt nicht und macht keine offene Ansicht am Rechner veraltet.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import { sameRepository } from '../../shared/pr-platform'
import type { PullRequest } from '../../shared/pull-requests'
import type { SyncProblem } from '../../shared/pull-request-view'
import { readTicket } from '../../shared/workflow/markdown'
import type { Ticket } from '../../shared/workflow/model'
import type { CommitFile, PullRequestGit } from '../ports/pull-request-git'
import { parseRecord, ticketsIn } from '../../shared/pull-request-record'
import { recordPath } from './records'
import type { ProjectState } from './state'
import { MAX_TICKETS } from './view'

/** Kürzer als die Minute, in der eine Änderung ankommen soll. */
const EVERY_MS = 25_000
/** Auf Wunsch sofort, aber kein Dauerfeuer auf GitHub. */
const ASKED_MS = 3_000

/** Ein Ticket am Commit seines Pull Requests; `ticket` fehlt, wenn es dort nicht liegt. */
interface CommitTicket {
  path: string
  ticket: Ticket | undefined
}

interface Live {
  startedAt: number
  /** Wie es dem Holen vom Git-Server ging; fehlt ohne Git-Server. */
  git?: { at?: number; failed?: true }
  running?: Promise<void> | undefined
  problem?: SyncProblem
  fresh?: Pick<ProjectState, 'remote' | 'login'> & { syncedAt: number }
  /** Je Commit: Er ändert sich nie, also wird jeder nur einmal gelesen. */
  tickets: Map<string, CommitTicket[]>
  /** Dasselbe für Branches ohne Stand von GitHub, je Pull Request. */
  tips: Map<string, { commit: string; tickets: CommitTicket[] }>
  /** Was Minimap selbst eben auf GitHub änderte, bis ein später begonnener Abgleich es auch nennt. */
  written: Map<string, { pull: PullRequest; at: number }>
}

type Remote = Pick<PullRequestGit, 'fetch' | 'refresh' | 'texts'>
type Texts = (files: CommitFile[]) => Promise<(string | undefined)[] | undefined>

function ticketAt({ commit, path }: CommitFile, text: string | undefined): CommitTicket {
  const entry = childEntry(ROOT_ENTRY, ...path.split('/'))
  return { path, ticket: entry && text !== undefined ? readTicket(entry, text, commit) : undefined }
}

/** Erst die Datensätze, dann die Tickets, die sie nennen. Ohne Antwort bleibt der Commit für den nächsten Abgleich offen. */
async function readCommits(pulls: { commit: string; pull: PullRequest }[], texts: Texts, known: Live['tickets']) {
  const records = pulls.flatMap(({ commit, pull }) => {
    const path = recordPath(pull.description)
    return path ? [{ commit, path }] : []
  })
  const read = records.length ? await texts(records) : []
  if (!read) return
  const listed = new Map(records.map(({ commit }, index) => [commit, parseRecord(read[index] ?? '')?.item.tickets]))
  const files = pulls.flatMap(({ commit, pull }) =>
    (listed.get(commit) ?? ticketsIn(pull.description)).slice(0, MAX_TICKETS).map((path) => ({ commit, path }))
  )
  const contents = files.length ? await texts(files) : []
  if (!contents) return
  for (const { commit } of pulls) known.set(commit, [])
  for (const [index, file] of files.entries()) known.get(file.commit)?.push(ticketAt(file, contents[index]))
}

export function createLive(remote: Remote) {
  const projects = new Map<string, Live>()
  function liveOf(project: string): Live {
    const live = projects.get(project) ?? {
      startedAt: -Infinity,
      tickets: new Map<string, CommitTicket[]>(),
      tips: new Map<string, { commit: string; tickets: CommitTicket[] }>(),
      written: new Map<string, { pull: PullRequest; at: number }>()
    }
    projects.set(project, live)
    return live
  }

  async function fetchGit(root: AbsolutePath, live: Live): Promise<void> {
    const done = await remote.fetch?.(root)
    if (!done || ('reason' in done && done.reason === 'none')) delete live.git
    else live.git = 'value' in done ? { at: Date.now() } : { ...live.git, failed: true }
  }

  /** Erst Git, dann GitHub: Was schon geholt ist, muss GitHub nicht noch einmal nennen. Scheitert eins, gilt das andere. */
  async function run(root: AbsolutePath, live: Live, known: readonly PullRequest[]): Promise<void> {
    await fetchGit(root, live)
    const answer = await remote.refresh?.(root, known)
    if (!answer || 'reason' in answer) {
      live.problem = answer?.reason ?? 'unsupported'
      return
    }
    delete live.problem
    const { items, login } = answer.value
    live.fresh = { remote: items, login, syncedAt: live.startedAt }
    const open = items.flatMap((pull) =>
      pull.platform && !pull.closed && !pull.merged ? [{ commit: pull.platform.head, pull }] : []
    )
    const heads = new Set(open.map(({ commit }) => commit))
    for (const commit of live.tickets.keys()) if (!heads.has(commit)) live.tickets.delete(commit)
    const missing = open.filter(({ commit }) => !live.tickets.has(commit))
    if (missing.length) await readCommits(missing, async (files) => remote.texts?.(root, files), live.tickets)
  }

  return {
    /**
     * Höchstens alle 25 Sekunden je Projekt, auch nach einem Fehlschlag. `known`: der Stand, den es fortschreibt.
     * `asked`: Jemand will ihn jetzt; läuft schon ein Abgleich, wartet er auf dessen Ende.
     */
    async refresh(root: AbsolutePath, project: string, known: readonly PullRequest[], asked = false): Promise<void> {
      const live = liveOf(project)
      const now = Date.now()
      if (live.running) return asked ? live.running : undefined
      if (now - live.startedAt < (asked ? ASKED_MS : EVERY_MS)) return
      live.startedAt = now
      live.running = run(root, live, known).finally(() => (live.running = undefined))
      await live.running
    },
    /** Legt den frischen Stand über den gespeicherten, solange der nicht jünger ist. */
    apply(project: string, state: ProjectState): void {
      const live = projects.get(project)
      if (!live) return
      const { fresh, written } = live
      if (fresh && fresh.syncedAt > (state.syncedAt ?? 0)) Object.assign(state, fresh)
      for (const [id, { at }] of written) if (at < (state.syncedAt ?? 0)) written.delete(id)
      if (written.size) state.remote = state.remote.map((pull) => written.get(pull.id)?.pull ?? pull)
    },
    /** Merkt sich den Stand, den GitHub nach einer eigenen Änderung nannte; `before`: der bisher bekannte. */
    wrote(project: string, pull: PullRequest, before: PullRequest): void {
      const signals = before.platform?.head === pull.platform?.head ? before.platform?.signals : undefined
      if (pull.platform && signals) pull.platform.signals = signals
      liveOf(project).written.set(pull.id, { pull, at: Date.now() })
    },
    /**
     * Ob GitHub ihn nicht mehr als offen nennt, obwohl sein Datensatz auf dem Rechner das noch sagt. Ein Datensatz, der
     * jünger ist als der Abgleich, gilt weiter.
     */
    isGone(project: string, { platform, updatedAt = 0 }: PullRequest): boolean {
      const fresh = projects.get(project)?.fresh
      if (!fresh || platform?.kind !== 'github' || updatedAt > fresh.syncedAt) return false
      const same = fresh.remote.filter((pull) => pull.platform && sameRepository(pull.platform, platform))
      return same.length > 0 && !same.some((pull) => pull.platform?.number === platform.number)
    },
    problem: (project: string): SyncProblem | undefined => projects.get(project)?.problem,
    fetched: (project: string): Live['git'] => projects.get(project)?.git,
    async tickets(root: AbsolutePath, project: string, pr: PullRequest): Promise<CommitTicket[] | undefined> {
      const { tickets, tips } = liveOf(project)
      const published = pr.platform && tickets.get(pr.platform.head)
      const { commit } = pr
      if (published?.length || !commit) return published ?? undefined
      const before = tips.get(pr.id)
      if (before?.commit === commit) return before.tickets
      const files = pr.tickets.slice(0, MAX_TICKETS).map((path) => ({ commit, path }))
      const texts = files.length ? await remote.texts?.(root, files) : []
      if (!texts) return undefined
      const read = files.map((file, index) => ticketAt(file, texts[index]))
      tips.set(pr.id, { commit, tickets: read })
      return read
    }
  }
}
