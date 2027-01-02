/**
 * Die Welt des Wächters für seine Tests (`watcher.test.ts`, `watcher-runs.test.ts`):
 * Board, Worktrees, Sessions und Starts im Speicher, von außen gesteuert.
 */
import { vi } from 'vitest'
import { createAutopilotStore } from '@src/main/adapters/app-data/autopilot-store'
import { createRunsStore } from '@src/main/adapters/app-data/runs-store'
import { createAutopilot, type AutopilotDependencies } from '@src/main/autopilot/watcher'
import type { AppData } from '@src/main/ports/app-data'
import type { AskAutopilotQuestion } from '@src/main/ports/autopilot-questions'
import type { FileReason } from '@src/main/ports/environment-files'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import { DEFAULT_AUTOPILOT, type AutopilotConfig } from '@src/shared/autopilot/config'
import type { TicketStartSettings } from '@src/main/autopilot/start-ticket'
import type { UnattendedStartOutcome } from '@src/shared/autopilot/unattended-start'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import type { AskedQuestion, UnsentDecision } from '@src/shared/autopilot/run-waits'
import { absolutePath, type AbsolutePath, type ConnectionId } from '@src/shared/brands'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { PathPlatform } from '@src/shared/path-containment'
import type { Session, StopSessionResult } from '@src/shared/session'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import { memoryAppData } from '@tests/fakes/app-data'
import type { AccountNeed } from '@src/shared/autopilot/account-wait'
import type { AccountLimits } from '@src/shared/accounts/limit'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { feature, session, ticket as buildTicket } from '../../builders'

export const ENV = absolutePath('/repo')
const workflow = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)

export const path = (number: string): string => `.scratch/f/issues/${number}-t.md`
export const ticket = (number: string, fields: Parameters<typeof buildTicket>[0] = {}): Ticket =>
  buildTicket({ path: path(number), feature: 'f', number, title: `T${number}`, stage: 'ready', ...fields })
export const worktreeOf = (number: string): WorktreeView => ({
  path: `/wt/f-${number}`,
  branch: `minimap/f/${number}-t`,
  base: 'main',
  owner: { kind: 'ticket', feature: 'f', number },
  state: { kind: 'clean' },
  since: 0
})

/** Ein Start, den der Test von außen beendet. */
interface PendingStart {
  ticket: string
  settings: TicketStartSettings
  finish(result: UnattendedStartOutcome): void
}

/** Ein Wecker des Wächters (`later`), den der Test von Hand auslöst. */
interface Wake {
  ms: number
  run(): void
  cancelled: boolean
}

/**
 * Die Welt des Wächters: Board, Worktrees, Sessions und die Starts, alles
 * veränderbar. `platform`: für `folderKey` (unter Windows ohne Groß und klein).
 */
/** Ein zweiter Wächter auf denselben App-Daten ist ein Neustart der App. */
export function world(appData: AppData = memoryAppData().appData, platform: PathPlatform = 'posix') {
  /** `autopilot`: die Markierung des Features `f` in seiner `spec.md` (always-on-agents/20); hier ab Werk an. */
  const board: { tickets: Ticket[]; doneInMain?: string[]; autopilot: boolean } = { tickets: [], autopilot: true }
  /** Was der Umzug der lokalen Auswahl markiert (Q109); `failing`: Features, deren `spec.md` sich nicht schreiben lässt. */
  const marking = { failing: [] as string[] }
  const known = { worktrees: true, sessions: true, chats: true }
  /** Lesungen, die scheitern: das Board als nicht lesbar, die Sessions mit einem Wurf, `git worktree list` ohne Antwort. */
  const broken = { board: false, sessions: false, git: false }
  const log = { error: vi.fn() }
  const worktrees: WorktreeView[] = []
  /** Worktrees, die Git schon kennt, die Worktrees aber noch nicht melden. */
  const hidden: WorktreeView[] = []
  const markAutomatic = vi.fn()
  const sessions: Session[] = []
  /** Die nativen Chats der App; nur für einen Rechner ohne Claude (`ticketHeld`). */
  const chats: Session[] = []
  /** Die Sessions mit offener Entscheidungsanmeldung (Q94). */
  const deciding: string[] = []
  /** Chats, die Minimap noch weckt (remote-control/543). */
  const waking: string[] = []
  /** Freigegebene Entscheidungen, die nicht hinausgingen (cli-aufrufe/53). */
  const unsent: UnsentDecision[] = []
  /** Die Rückfragen in der Inbox (agent-inbox/13); `inbox.on`: Sie nimmt welche an. */
  const inbox = {
    on: false,
    asked: [] as AskedQuestion[],
    /** So viele Fragen weist sie noch mit „gerade nicht“ ab. */
    held: 0,
    /** Abgeschaltet, während Fragen offen sind. */
    off: false
  }
  /** Eben fortgesetzte Sessions und bis wann das zählt. */
  const resumed: { sessionId: string; until: number }[] = []
  const askQuestion = vi.fn<AskAutopilotQuestion>(async (_root, { sessionId, startedAt, line }) => {
    if (!inbox.on) return 'unavailable'
    if (inbox.held > 0) {
      inbox.held--
      return 'later'
    }
    const messageId = `frage-${line}`
    if (!inbox.asked.some((one) => one.messageId === messageId))
      inbox.asked.push({ sessionId, startedAt, line, threadId: `chat-${line}`, messageId, state: 'open' })
    return 'asked'
  })
  const pending: PendingStart[] = []
  const closers = new Map<ConnectionId, () => void>()
  const published: AutopilotView[] = []
  const wakes: Wake[] = []
  /** Das Konto der Starts und was über sein Limit bekannt ist (mehrere-konten/10). */
  const account: { instance: string } & AccountLimits = { instance: 'claude', reading: false }
  /** Was das Konto vom Nutzer braucht (mehrere-konten/04, 08). */
  const accountNeed = vi.fn(async (): Promise<AccountNeed | undefined> => undefined)
  let clock = 1_000
  /** Wie oft der Wächter gelesen hat: Nur eine Lesung fragt die Konfiguration des Workflows. */
  let reads = 0
  const start = vi.fn(
    (_environment: string, ticketPath: string, settings: TicketStartSettings) =>
      new Promise<UnattendedStartOutcome>((resolve) => pending.push({ ticket: ticketPath, settings, finish: resolve }))
  )
  /** `claude stop` (laufgrenzen/05): beendet ab Werk die Session; `mockResolvedValueOnce` lässt es scheitern. */
  const stop = vi.fn(async (sessionId: string): Promise<StopSessionResult> => {
    const one = sessions.find(({ id }) => id === sessionId)
    if (!one) return { ok: true, stopped: false }
    Object.assign(one, { status: 'ended', location: 'nowhere' })
    return { ok: true, stopped: true }
  })
  const noteLimit = vi.fn(async (): Promise<{ reason?: FileReason }> => ({}))
  const deps: AutopilotDependencies = {
    start,
    stopSession: stop,
    noteLimit,
    claimTicket: () => ({ dispose: () => {} }),
    limitOf: () => account,
    accountNeed,
    store: createAutopilotStore(appData, { error: vi.fn() }, 'posix'),
    runs: createRunsStore(appData, { error: vi.fn() }, 'posix'),
    workflowConfigOf: async () => {
      reads++
      return workflow
    },
    boardOf: async () => ({
      root: '.scratch',
      features: [feature({ id: 'f', path: '.scratch/f', title: 'f', autopilot: board.autopilot })],
      tickets: board.tickets,
      unreadable: [],
      doneInMain: board.doneInMain,
      ...(broken.board && { problem: 'unreadable' as const })
    }),
    worktreesOf: () => (known.worktrees ? worktrees : undefined),
    sessionsOf: async () => {
      if (broken.sessions) throw new Error('Sessions nicht lesbar')
      return known.sessions ? sessions : undefined
    },
    chatsOf: () => (known.chats ? chats : undefined),
    // Wie ein frisches `git worktree list`: der Worktree des Tickets, wenn die Welt ihn kennt.
    ticketWorktree: async (_environment, ticketPath) => {
      if (broken.git) return { reason: 'git-unavailable' }
      const number = /(\d+)-t\.md$/.exec(ticketPath)?.[1]
      return [...worktrees, ...hidden].find(({ owner }) => owner.kind === 'ticket' && owner.number === number)?.path
    },
    markAutomatic,
    decidingSessions: async () => [
      ...deciding,
      ...inbox.asked.filter(({ state }) => state === 'open' && !inbox.off).map(({ sessionId }) => sessionId)
    ],
    resumedSessions: async () => resumed.filter(({ until }) => until > clock),
    askedQuestions: async () => [...inbox.asked],
    askQuestion,
    wakingSessions: async () => waking,
    unsentDecisions: async () => unsent,
    markFeatures: vi.fn(async (_environment: AbsolutePath, ids: readonly string[]) =>
      ids.map((id) => {
        if (marking.failing.includes(id))
          return {
            feature: id,
            result: { kind: 'failed' as const, reason: 'locked' as const, entry: `.scratch/${id}/spec.md` }
          }
        if (id === 'f') board.autopilot = true
        return { feature: id, result: { kind: 'saved' as const } }
      })
    ),
    publish: (_page, state) => published.push(state),
    whenClosed: (page, closed) => closers.set(page.id, closed),
    now: () => clock,
    later: (ms, run) => {
      const wake: Wake = { ms, run, cancelled: false }
      wakes.push(wake)
      return () => {
        wake.cancelled = true
      }
    },
    platform,
    log,
    collectMs: 0
  }
  const autopilot = createAutopilot(deps)
  return {
    appData,
    autopilot,
    deps,
    board,
    marking,
    known,
    chats,
    broken,
    log,
    worktrees,
    hidden,
    markAutomatic,
    sessions,
    deciding,
    waking,
    unsent,
    inbox,
    resumed,
    askQuestion,
    pending,
    start,
    stop,
    noteLimit,
    published,
    wakes,
    account,
    accountNeed,
    configure: (config: Partial<AutopilotConfig>) => autopilot.saveConfig(ENV, { ...DEFAULT_AUTOPILOT, ...config }),
    open: (id = 1): Page => {
      const page = fakePage(id)
      autopilot.attach(ENV, page)
      return page
    },
    close: (id = 1) => closers.get(windowConnectionId(id))?.(),
    reads: () => reads,
    /** Das Fenster öffnet oder schließt den Dialog „Autopilot“ (Q47). */
    dialog: (open: boolean, id = 1) => autopilot.dialog(ENV, fakePage(id), open),
    /** Die Sessions wurden neu gelesen (`sessions.onListed`). */
    listed: () => autopilot.sessionsListed(ENV),
    tick: (ms: number) => (clock += ms),
    /** Der Start des Tickets gelingt: Worktree, Session *läuft*, `stage: build` in der Kopie. */
    succeed(number: string, id = `s-${number}`) {
      const at = pending.findIndex((one) => one.ticket === path(number))
      const [one] = pending.splice(at, 1)
      worktrees.push(worktreeOf(number))
      sessions.push(
        session({ id, status: 'running', location: 'background', worktree: `/wt/f-${number}`, automatic: true })
      )
      board.tickets = board.tickets.map((entry) =>
        entry.path === path(number) ? { ...entry, stage: 'build', sessions: [sid(id)] } : entry
      )
      one!.finish({ sessionId: sid(id), worktree: `/wt/f-${number}` })
    },
    /** Der Start scheitert nach dem Worktree: Das Ticket steht mit Worktree wieder in „Bereit“. */
    fail(
      number: string,
      reason: 'start-failed' | 'prepare-failed' = 'start-failed',
      { listed = true, launched = false } = {}
    ) {
      const at = pending.findIndex((one) => one.ticket === path(number))
      const [one] = pending.splice(at, 1)
      // Ungelistet kennt Git den neuen Worktree schon, die Worktrees melden ihn noch nicht.
      if (listed) worktrees.push(worktreeOf(number))
      else hidden.push(worktreeOf(number))
      one!.finish({
        reason,
        worktree: `/wt/f-${number}`,
        output: `${reason} bei ${number}`,
        ...(launched && { launched: true as const })
      })
    },
    /** Die Session des Tickets ist fertig und wartet: Sie gibt ihren Platz frei (Q8). */
    idle(number: string) {
      const one = sessions.find(({ worktree }) => worktree === `/wt/f-${number}`)
      if (one) one.status = 'free'
    },
    refresh: () => autopilot.touch(ENV)
  }
}

/** Wartet, bis die Lesungen und Starts gelaufen sind: einige Runden der Ereignisschleife, unabhängig von der Last. */
export async function settled(): Promise<void> {
  for (let round = 0; round < 20; round++) await new Promise((resolve) => setTimeout(resolve, 1))
}

export const started = (start: ReturnType<typeof world>['start']): string[] =>
  start.mock.calls.map(([, ticket]) => ticket)

export type World = ReturnType<typeof world>
export const runsOf = (w: World) => createRunsStore(w.appData, { error: vi.fn() }, 'posix').runs(ENV)
export const memoryOf = (w: World) => w.deps.store.memory(ENV)

/** Ticket `01` ist geholt, sein Lauf *läuft* seit `1_000`. */
export async function running(numbers: readonly string[] = ['01'], concurrency = 1): Promise<World> {
  const w = world()
  w.board.tickets = numbers.map((number) => ticket(number))
  w.configure({ on: true, concurrency })
  w.open()
  await settled()
  w.succeed('01')
  await settled()
  return w
}

/** Die Uhr rückt vor, und der Wächter liest neu. */
export async function after(w: World, ms: number): Promise<void> {
  w.tick(ms)
  w.refresh()
  await settled()
}
