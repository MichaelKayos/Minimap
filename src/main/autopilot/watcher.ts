/**
 * Der Wächter des Autopilots (always-on-agents/04, Spec Q8, Q10, Q13, Q14,
 * Q20, Q24, Q27, Q28, Q36): einer je Ordner im Hauptprozess, auch wenn der
 * Ordner in mehreren Fenstern offen ist; er lebt, solange eines davon offen
 * ist. Er beobachtet nicht selbst: Board, Worktrees und Sessions haben ihre
 * Wächter und Abfragen schon, deren Meldungen rufen `attach` und `touch`.
 * Dann liest er (`follow`, eine Lesung zur Zeit), berechnet die Warteschlange
 * (`autopilotQueue`) und startet abholbare Tickets mit dem Start ohne Klick
 * (always-on-agents/03), bis die Gleichzeitigkeit erreicht ist. Was er
 * entscheidet, steht rein in `src/shared/autopilot/watch.ts`.
 *
 * Er startet nichts, bevor er alles kennt: die Worktrees (sonst sähe ein
 * beanspruchtes Ticket aus wie ein neues in „Bereit“), den Status der Sessions
 * (sonst gälte keine als lebend) und ein lesbares Board. Laufende und gerade
 * gelungene Starts merkt er sich je Ordner über das Fenster hinaus (ein Neuladen
 * startet so nichts doppelt); Reihe, Anhalten und gescheiterte Starts stehen in
 * `autopilot.json` und gelten auch nach einem Neustart. Den Verlauf der Läufe
 * (always-on-agents/07) schreibt er bei jedem Start und nach jeder Lesung in
 * `autopilot-runs.json`; die Entscheidungen stehen in `src/shared/autopilot/runs.ts`.
 *
 * Er liest seltener (always-on-agents/12, Q47): nur, solange er an ist oder ein
 * Fenster des Ordners den Dialog „Autopilot“ offen hat (`watching`), und bei den
 * Sessions nur, wenn sich ihr Fingerabdruck ändert (`sessionPrint`: Liste,
 * Status, Ort), nicht bei jedem Zuwachs eines Transkripts. Einschalten,
 * Ausschalten, „Fortsetzen“, das Öffnen des Dialogs und ein Start lesen sofort.
 */
import type { AbsolutePath, ConnectionId, SessionId } from '../../shared/brands'
import type { AutopilotConfig } from '../../shared/autopilot/config'
import { queueFor, selectedSettings, retrySettings, type Look } from './start-selection'
import type { TicketStartSettings } from './start-ticket'
import { ticketClaim } from '../../shared/autopilot/queue'
import { sessionLookup } from '../../shared/workflow/board'
import { observedRuns, runsView, startedRun, type AutopilotView } from '../../shared/autopilot/runs'
import { sessionPrint } from '../../shared/autopilot/session-print'
import { keptOutput, type UnattendedStartOutcome } from '../../shared/autopilot/unattended-start'
import { adoptedFailures, occupyingSessions, reservedSlots } from '../../shared/autopilot/slots'
import {
  afterStart,
  keptFailures,
  resumed,
  retryRefusal,
  SETTLE_MS,
  stillSettling,
  stillWaiting,
  ticketsToStart,
  unknownState,
  unlistedWorktrees,
  watchState,
  type AutopilotMemory,
  type AutopilotState,
  type RetryOutcome,
  type SettlingStart,
  type WaitingWorktree
} from '../../shared/autopilot/watch'
import type { WorktreeView } from '../../shared/git/worktrees'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import { follow, type Follower } from '../../shared/util/follow'
import type { WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import type { Logger } from '../ports/logger'
import type { Connection } from '../ports/connection'
import type { AutopilotStore } from './autopilot-store'
import type { RunsStore } from './runs-store'

/** So lange sammelt der Wächter Meldungen, bevor er liest. */
const COLLECT_MS = 150

/** Was der Wächter von außen braucht. Kommt aus dem Zusammenbau (`app/autopilot-parts.ts`). */
export interface AutopilotDependencies {
  /** Der Start ohne Klick (always-on-agents/03). */
  start(environmentPath: AbsolutePath, ticket: string, settings: TicketStartSettings): Promise<UnattendedStartOutcome>
  store: AutopilotStore
  /** Der Verlauf der Läufe (always-on-agents/07). */
  runs: RunsStore
  workflowConfigOf(environmentPath: AbsolutePath): Promise<WorkflowConfig>
  /** Der Stand des Boards mit den geltenden Fassungen aus den Worktrees, wie die Fenster ihn bekommen. */
  boardOf(environmentPath: AbsolutePath, root: string): Promise<WorkflowSnapshot>
  /** Die Worktrees der Umgebung; `undefined`, solange sie kein Fenster gemeldet hat. */
  worktreesOf(environmentPath: AbsolutePath): readonly WorktreeView[] | undefined
  /** Die Sessions der Umgebung; `undefined`, solange ihr Status nicht bekannt ist. */
  sessionsOf(environmentPath: AbsolutePath): Promise<readonly Session[] | undefined>
  /**
   * Der Worktree des Tickets aus einem frischen `git worktree list`
   * (`worktrees.ticketWorktree`): ob der Worktree eines Fehlstarts aufgeräumt
   * ist oder die Worktrees ihn nur noch nicht melden (Q37). Aufgeräumt nur bei
   * `undefined` (Git nennt keinen); ein Grund, etwa `git-unavailable`, oder ein
   * Wurf zählt als vorhanden (Q84).
   */
  ticketWorktree(environmentPath: AbsolutePath, ticket: string): Promise<string | { reason: string } | undefined>
  /** Merkt eine Session als „automatisch“ (`sessions.markAutomatic`), die nach `launched` im Worktree auftauchte. */
  markAutomatic(sessionId: SessionId): void
  /** Schickt einem Fenster den Stand mit den Läufen (`autopilot.changed`). */
  publish(page: Connection, state: AutopilotView): void
  /** Ruft `closed`, sobald das Fenster zu ist oder neu lädt; sofort, wenn es das schon ist. */
  whenClosed(page: Connection, closed: () => void): void
  now(): number
  /** Ruft `run` einmal nach `ms`; gibt zurück, wie man es absagt. Ab Werk `setTimeout`. */
  later?(ms: number, run: () => void): () => void
  /** Für `folderKey`: derselbe Ordner, wie ihn Fenster, Git und Sessions verschieden schreiben. */
  platform: PathPlatform
  log: Pick<Logger, 'error'>
  collectMs?: number
}

const afterTimeout = (ms: number, run: () => void): (() => void) => {
  const timer = setTimeout(run, ms)
  return () => clearTimeout(timer)
}

/**
 * Ein beobachteter Ordner: seine Fenster, seine Lesung, der zuletzt gemeldete
 * Stand und wie der Wecker für die nächste Frist abgesagt wird (`wake`).
 */
interface Folder {
  readonly environmentPath: AbsolutePath
  readonly pages: Map<ConnectionId, Connection>
  /** Die Fenster mit offenem Dialog „Autopilot“ (Q47): Solange eines da ist, liest der Wächter auch ausgeschaltet. */
  readonly dialogs: Set<ConnectionId>
  /** Der gespeicherte Schalter, hier gehalten: Die Meldungen der Sessions kommen oft, auch ausgeschaltet. */
  on: boolean
  /** Der Fingerabdruck der Sessions der letzten Lesung oder Meldung; `undefined` vor der ersten. */
  print: string | undefined
  readonly follower: Follower
  state: AutopilotView | undefined
  sent: string
  cancelWake?: (() => void) | undefined
  /** Eine Lesung scheiterte zuletzt: Das Protokoll nennt es einmal, bis eine gelingt. */
  failing: boolean
}

/** Die Starts eines Ordners, auch ohne Fenster. */
interface FolderStarts {
  /** Laufende Starts; nie zwei eines Tickets. */
  readonly starting: Set<string>
  /** Gelungene Starts, bis die Warteschlange sie als beansprucht sieht. */
  settling: SettlingStart[]
  /** Fehlstarts mit Worktree, bis die Worktrees ihn melden (`WaitingWorktree`). */
  waiting: WaitingWorktree[]
  /** Tickets, deren Worktree ein frisches `git worktree list` nicht mehr kennt (`unlistedWorktrees`). */
  readonly gone: Set<string>
  /** Wann ein Ticket zuletzt so geprüft wurde; laufende Prüfungen ohne Zeit. */
  readonly checked: Map<string, number | undefined>
}

/** Die Wächter aller Ordner, einmal im Zusammenbau angelegt. */
export function createAutopilot(deps: AutopilotDependencies) {
  const { store, log, now } = deps
  const later = deps.later ?? afterTimeout
  /** Alle Maps je Ordner unter `folderKey`: Fenster und Sessions schreiben denselben Ordner verschieden. */
  const keyOf = (environmentPath: string): string => folderKey(environmentPath, deps.platform)
  const folders = new Map<string, Folder>()
  /** Die Starts je Ordner; gilt über das Fenster hinaus. */
  const startsByFolder = new Map<string, FolderStarts>()

  function startsOf(environmentPath: AbsolutePath): FolderStarts {
    const key = keyOf(environmentPath)
    let starts = startsByFolder.get(key)
    if (!starts) {
      starts = { starting: new Set(), settling: [], waiting: [], gone: new Set(), checked: new Map() }
      startsByFolder.set(key, starts)
    }
    return starts
  }

  /**
   * Stellt den Wecker des Ordners auf die früheste Frist von „gerade gestartet“
   * und „wartet auf den Worktree“: Dann liest der Wächter neu, auch wenn sonst
   * nichts meldet. Ein Wecker je Ordner, keine Schleife.
   */
  function wake(environmentPath: AbsolutePath, deadlines: readonly { until: number }[]): void {
    const folder = folders.get(keyOf(environmentPath))
    if (!folder) return
    folder.cancelWake?.()
    folder.cancelWake = undefined
    if (deadlines.length === 0) return
    const until = Math.min(...deadlines.map((one) => one.until))
    folder.cancelWake = later(Math.max(0, until - now()), () => touch(environmentPath))
  }

  async function look(environmentPath: AbsolutePath): Promise<Look | undefined> {
    const seenSince = now()
    const sessions = await deps.sessionsOf(environmentPath)
    remember(environmentPath, sessionPrint(sessions))
    if (!sessions) return undefined
    const workflow = await deps.workflowConfigOf(environmentPath)
    // Unmittelbar vor dem Board: Es liest die Worktrees, die es in diesem Augenblick kennt.
    const worktrees = deps.worktreesOf(environmentPath)
    if (!worktrees) return undefined
    const snapshot = await deps.boardOf(environmentPath, workflow.root)
    if (snapshot.problem) return undefined
    return { seenSince, workflow, snapshot, worktrees, sessions }
  }

  /** Der Stand mit den Läufen des Ordners, wie die Fenster ihn bekommen. */
  const withRuns = (environmentPath: AbsolutePath, state: AutopilotState): AutopilotView => ({
    ...state,
    runs: runsView(deps.runs.runs(environmentPath))
  })

  function show(environmentPath: AbsolutePath, found: AutopilotState): void {
    const folder = folders.get(keyOf(environmentPath))
    if (!folder) return
    const state = withRuns(environmentPath, found)
    folder.state = state
    const text = JSON.stringify(state)
    if (text === folder.sent) return
    folder.sent = text
    for (const page of folder.pages.values()) if (!page.isClosed()) deps.publish(page, state)
  }

  async function currentQueue(environmentPath: AbsolutePath) {
    const fresh = await look(environmentPath)
    const current = store.config(environmentPath)
    if (!fresh || !current.on || store.memory(environmentPath).paused) return undefined
    return queueFor(fresh, current)
  }

  /** Entscheidet nach einer Lesung: Gedächtnis aufräumen, starten, Stand melden. */
  function decide(environmentPath: AbsolutePath, found: Look | undefined): void {
    const config = store.config(environmentPath)
    let memory = store.memory(environmentPath)
    const starts = startsOf(environmentPath)
    const { starting } = starts
    // Ohne Lesung (Board mit Problem, Worktrees nicht gemeldet) liest erst die nächste Meldung von Board oder
    // Worktrees wieder, nicht jede Meldung der Sessions mit gleichem Fingerabdruck (always-on-agents/12).
    if (!found) return show(environmentPath, unknownState(config, memory, starting))
    const folder = folders.get(keyOf(environmentPath))
    if (folder) folder.failing = false
    const { workflow, snapshot, sessions, seenSince } = found
    const queue = queueFor(found, config)
    const settling = stillSettling(starts.settling, queue, now(), { sessions, gone: [...starts.gone] })
    starts.settling = settling
    const waiting = stillWaiting(starts.waiting, queue, now())
    starts.waiting = waiting
    wake(environmentPath, [...settling, ...waiting])
    deps.runs.update(environmentPath, (runs) =>
      observedRuns(runs, {
        workflow,
        tickets: snapshot.tickets,
        sessions,
        pending: [...starting, ...settling.map(({ ticket }) => ticket), ...snapshot.unreadable],
        stuck: queue.stuck.map(({ ticket }) => ticket.path),
        seenSince,
        now: now()
      })
    )
    memory = adopt(environmentPath, memory, sessions)
    // Vor dem Aufräumen: Ein Fehlstart, dessen Session lebt, belegt weiter, auch wenn er gleich wegfällt.
    const running = occupyingSessions(sessions, { failures: memory.failures, runs: deps.runs.runs(environmentPath) })
    const reserved = reservedSlots(memory.failures, now())
    // Solange der Wächter auf den neuen Worktree wartet, fragt er Git nicht (`waiting`).
    const unlisted = unlistedWorktrees(memory.failures, queue, settling)
    checkGone(
      environmentPath,
      unlisted.filter((ticket) => !waiting.some((one) => one.ticket === ticket))
    )
    const failures = keptFailures(memory.failures, queue, {
      seenSince,
      unreadable: snapshot.unreadable,
      waiting,
      gone: [...starts.gone]
    })
    if (failures.length !== memory.failures.length) {
      for (const ticket of starts.gone)
        if (!failures.some((failed) => failed.ticket === ticket)) starts.gone.delete(ticket)
      memory = { ...memory, failures }
      store.saveMemory(environmentPath, memory)
    }
    const facts = { queue, config, memory, starting, settling, waiting, running, reserved }
    for (const ticket of ticketsToStart(facts)) {
      const settings = selectedSettings(ticket, queue, config, () => currentQueue(environmentPath))
      if (settings) void launch(environmentPath, ticket, { manual: false, settings })
    }
    show(environmentPath, watchState(facts))
  }

  /**
   * Fehlstarts nach `launched` bekommen die Session, die im Worktree ihres
   * Tickets auftaucht (`adoptedFailures`); sie trägt danach das Zeichen
   * „automatisch“ und belegt ihren Platz, auch wenn der Fehlstart wegfällt (Q43).
   */
  function adopt(
    environmentPath: AbsolutePath,
    memory: AutopilotMemory,
    sessions: readonly Session[]
  ): AutopilotMemory {
    const failures = adoptedFailures(memory.failures, sessions, { now: now(), platform: deps.platform })
    if (failures === memory.failures) return memory
    failures.forEach(({ sessionId }, at) => {
      if (sessionId !== undefined && memory.failures[at]?.sessionId === undefined) deps.markAutomatic(sessionId)
    })
    const next = { ...memory, failures: [...failures] }
    store.saveMemory(environmentPath, next)
    return next
  }

  /**
   * Fragt Git frisch, ob der Worktree eines Fehlstarts aufgeräumt ist, den die
   * Worktrees nicht mehr melden (Q37): Erst dann fällt der Fehlstart weg. Melden
   * sie ihn nur noch nicht, bleibt er (Q13); scheitert Git, auch (Q84). Je Ticket höchstens eine Frage je
   * `SETTLE_MS`; eine Antwort „aufgeräumt“ liest neu.
   */
  function checkGone(environmentPath: AbsolutePath, tickets: readonly string[]): void {
    const { gone, checked } = startsOf(environmentPath)
    for (const ticket of tickets) {
      if (gone.has(ticket) || checked.has(ticket)) {
        const at = checked.get(ticket)
        if (gone.has(ticket) || at === undefined || now() < at + SETTLE_MS) continue
      }
      checked.set(ticket, undefined)
      void deps
        .ticketWorktree(environmentPath, ticket)
        .then((found) => {
          if (found !== undefined) return
          gone.add(ticket)
          read(environmentPath)
        })
        .catch((error: unknown) => log.error(`Autopilot prüft den Worktree von ${ticket}`, error))
        .finally(() => checked.set(ticket, now()))
    }
  }

  /**
   * Startet ein Ticket und merkt sich das Ergebnis. Ein Wurf (darf nicht
   * vorkommen) gilt als *Start gescheitert* mit der Meldung als Ausgabe.
   */
  async function launch(
    environmentPath: AbsolutePath,
    ticket: string,
    { manual, settings }: { manual: boolean; settings: TicketStartSettings }
  ): Promise<UnattendedStartOutcome> {
    const starts = startsOf(environmentPath)
    starts.starting.add(ticket)
    read(environmentPath)
    starts.gone.delete(ticket)
    starts.checked.delete(ticket)
    let result: UnattendedStartOutcome
    try {
      result = await deps.start(environmentPath, ticket, settings)
    } catch (error) {
      log.error(`Autopilot startet ${ticket}`, error)
      result = { reason: 'start-failed', output: keptOutput(error instanceof Error ? error.message : String(error)) }
    } finally {
      starts.starting.delete(ticket)
    }
    const at = now()
    store.saveMemory(environmentPath, afterStart(store.memory(environmentPath), ticket, result, { now: at, manual }))
    deps.runs.update(environmentPath, (runs) => startedRun(runs, ticket, result, { now: at, manual }))
    if (!('reason' in result)) {
      starts.settling = [...starts.settling, { ticket, sessionId: result.sessionId, until: at + SETTLE_MS }]
    } else if (result.worktree !== undefined || result.reason === 'no-window') {
      // Bis Git den Worktree meldet; ohne Fenster eine Weile kein neuer Versuch (der Wächter endet ohnehin).
      starts.waiting = [...starts.waiting, { ticket, until: at + SETTLE_MS }]
    }
    read(environmentPath)
    return result
  }

  /** Liest der Wächter gerade? An, oder ein Fenster hat den Dialog offen (Q47). */
  const watching = (folder: Folder): boolean => folder.on || folder.dialogs.size > 0

  /** Etwas hat sich geändert: neu lesen, wenn der Wächter gerade liest (`watching`). */
  function touch(environmentPath: string): void {
    const folder = folders.get(keyOf(environmentPath))
    if (folder && watching(folder)) folder.follower.touch()
  }

  /** Neu lesen, auch ausgeschaltet: nach Einschalten, Ausschalten, „Fortsetzen“, Dialog und Start. */
  function read(environmentPath: string): void {
    folders.get(keyOf(environmentPath))?.follower.touch()
  }

  function remember(environmentPath: string, print: string | undefined): void {
    const folder = folders.get(keyOf(environmentPath))
    if (folder) folder.print = print
  }

  /**
   * Die Sessions wurden neu gelesen (`sessions.onListed`, etwa alle 250 ms,
   * solange Agents arbeiten): neu lesen nur bei geändertem Fingerabdruck (Q47).
   */
  async function sessionsListed(environmentPath: string): Promise<void> {
    const folder = folders.get(keyOf(environmentPath))
    if (!folder || !watching(folder)) return
    let print: string
    try {
      print = sessionPrint(await deps.sessionsOf(folder.environmentPath))
    } catch {
      // Die Lesung scheitert dann ebenso und meldet es (`failed`); die nächste gelungene Abfrage liest wieder.
      folder.print = undefined
      return folder.follower.touch()
    }
    if (print === folder.print || folders.get(keyOf(environmentPath)) !== folder) return
    folder.print = print
    folder.follower.touch()
  }

  function close(key: string, folder: Folder): void {
    folder.cancelWake?.()
    folder.follower.close()
    if (folders.get(key) === folder) folders.delete(key)
  }

  function createFolder(environmentPath: AbsolutePath): Folder {
    return {
      environmentPath,
      pages: new Map(),
      dialogs: new Set(),
      on: store.config(environmentPath).on,
      print: undefined,
      state: undefined,
      sent: '',
      failing: false,
      follower: follow<Look | undefined>({
        read: () => look(environmentPath),
        same: () => false,
        publish: (found) => decide(environmentPath, found),
        collectMs: deps.collectMs ?? COLLECT_MS,
        // Einmal ins Protokoll, bis eine Lesung gelingt; erst eine Meldung von Board, Worktrees oder eine
        // geänderte Session liest wieder, nicht jede Meldung der Sessions (always-on-agents/12).
        failed: (error) => {
          const folder = folders.get(keyOf(environmentPath))
          if (folder?.failing) return
          if (folder) folder.failing = true
          log.error(`Autopilot in ${environmentPath}`, error)
        }
      })
    }
  }

  /** Ein Fenster zeigt den Ordner (sein Board meldet einen Stand): Der Wächter lebt, solange eines offen ist. */
  function attach(environmentPath: AbsolutePath, page: Connection): void {
    const key = keyOf(environmentPath)
    let folder = folders.get(key)
    if (!folder) {
      folder = createFolder(environmentPath)
      folders.set(key, folder)
    }
    const own = folder
    if (!own.pages.has(page.id)) {
      own.pages.set(page.id, page)
      if (own.state) deps.publish(page, own.state)
      deps.whenClosed(page, () => {
        own.pages.delete(page.id)
        own.dialogs.delete(page.id)
        if (own.pages.size === 0) close(key, own)
      })
    }
    touch(environmentPath)
  }

  return {
    attach,
    /** Board oder Worktrees des Ordners haben sich geändert: neu lesen, wenn er gerade liest. */
    touch,
    sessionsListed,
    /** Ein Fenster öffnet oder schließt den Dialog „Autopilot“ (Q47); Öffnen liest sofort. */
    dialog(environmentPath: AbsolutePath, page: Connection, open: boolean): void {
      // Zu: in jedem Ordner, falls das Fenster inzwischen einen anderen zeigt.
      if (!open) return folders.forEach((folder) => folder.dialogs.delete(page.id))
      attach(environmentPath, page)
      folders.get(keyOf(environmentPath))?.dialogs.add(page.id)
      read(environmentPath)
    },
    /** Der Stand für den Dialog; ohne Wächter aus dem Gespeicherten. */
    stateOf: (environmentPath: AbsolutePath): AutopilotView =>
      folders.get(keyOf(environmentPath))?.state ??
      withRuns(
        environmentPath,
        unknownState(
          store.config(environmentPath),
          store.memory(environmentPath),
          startsByFolder.get(keyOf(environmentPath))?.starting ?? new Set()
        )
      ),
    configOf: (environmentPath: AbsolutePath): AutopilotConfig => store.config(environmentPath),
    /** „Übernehmen“ im Dialog (Q31): speichert, der Wächter liest neu und holt danach. */
    saveConfig(environmentPath: AbsolutePath, config: AutopilotConfig): void {
      store.saveConfig(environmentPath, config)
      const folder = folders.get(keyOf(environmentPath))
      if (folder) folder.on = config.on
      read(environmentPath)
    },
    /** „Fortsetzen“: hebt „angehalten“ auf (Q14). */
    resume(environmentPath: AbsolutePath): void {
      store.saveMemory(environmentPath, resumed(store.memory(environmentPath)))
      read(environmentPath)
    },
    /**
     * „Erneut starten“ (Q36): startet genau dieses Ticket sofort, auch wenn der
     * Autopilot aus oder angehalten ist oder alle Plätze belegt sind; zählt
     * nicht zu den Fehlstarts. Nach *Vorbereitung gescheitert* bereitet der
     * Start den Worktree noch einmal vor. Läuft ein Start des Tickets, gelang er
     * gerade, arbeitet in seinem Worktree eine Session, ist ihr Status oder
     * die Liste unbekannt (Q75) oder fehlt der Ordner seines Worktrees (Q77):
     * der Grund (`retryRefusal`), kein zweiter Prozess daneben, kein zweiter Worktree.
     */
    async retry(environmentPath: AbsolutePath, ticket: string): Promise<RetryOutcome> {
      const current = await look(environmentPath)
      if (!current) return { reason: 'unknown' }
      const { sessions, worktrees, snapshot } = current
      // Nach dem Warten geprüft: Ein zweites „Erneut starten“ kann inzwischen gestartet sein.
      const { starting, settling } = startsOf(environmentPath)
      const refused = retryRefusal(ticket, { starting, settling, worktrees, sessions, platform: deps.platform })
      if (refused) return { reason: refused }
      const linked = snapshot.tickets.find((item) => item.path === ticket)
      const claim = linked && ticketClaim(linked, sessionLookup(sessions))
      if (claim) return { reason: claim.reason === 'live' ? 'working' : 'unknown' }
      const last = store.memory(environmentPath).failures.find((failed) => failed.ticket === ticket)
      const settings = retrySettings(store.config(environmentPath), last)
      const result = await launch(environmentPath, ticket, { manual: true, settings })
      return 'reason' in result ? { reason: result.reason } : { sessionId: result.sessionId }
    },
    dispose(): void {
      for (const [key, folder] of [...folders]) close(key, folder)
    }
  }
}

export type Autopilot = ReturnType<typeof createAutopilot>
