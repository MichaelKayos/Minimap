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
 * Er liest seltener (always-on-agents/12, Q47): nur, solange er an ist, ein
 * Fenster des Ordners den Dialog „Autopilot“ offen hat oder ein Lauf offen ist,
 * dessen Zeitgrenze gilt (`watching`, laufgrenzen/05), und bei den
 * Sessions nur, wenn sich ihr Fingerabdruck ändert (`sessionPrint`: Liste,
 * Status, Ort), nicht bei jedem Zuwachs eines Transkripts. Einschalten,
 * Ausschalten, „Fortsetzen“, das Öffnen des Dialogs und ein Start lesen sofort.
 */
import type { AbsolutePath, ConnectionId } from '../../shared/brands'
import type { AutopilotConfig } from '../../shared/autopilot/config'
import { createPrSelection } from './pr-selection'
import { selectionOffer, type AdoptOutcome } from '../../shared/autopilot/selection-offer'
import { adoptSelection } from './adopt-selection'
import { printOf, waitsOf, watcherRead } from './watcher-read'
import { queueFor, selectedSettings, type Look } from './start-selection'
import type { TicketStartSettings } from './start-ticket'
import { manualRetry } from './retry'
import { timeLimit } from './time-limit'
import { waker, type Wake } from './wake'
import { hasOpenRun, holdAtLimit } from '../../shared/autopilot/run-limit'
import { folderStarts, reserveTicket, type LaunchOutcome } from './folder-starts'
import { ticketHolder } from './ticket-held'
import { observedRuns, runsView, startedRun, type AutopilotView } from '../../shared/autopilot/runs'
import { adoptedFailures, occupyingSessions, reservedSlots } from '../../shared/autopilot/slots'
import {
  afterStart,
  keptFailures,
  resumed,
  SETTLE_MS,
  stillSettling,
  stillWaiting,
  unknownState,
  unlistedWorktrees,
  watchState,
  type AutopilotMemory,
  type AutopilotState
} from '../../shared/autopilot/watch'
import { folderKey } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import { follow, type Follower } from '../../shared/util/follow'
import type { Connection } from '../ports/connection'
import { afterTimeout, syncSchedule, syncReader } from './sync'
import type { AutopilotDependencies } from './watcher-dependencies'
export type { AutopilotDependencies } from './watcher-dependencies'
import { sameTarget, bindIncrement } from './rank-queue'
import { guardStore } from './guard-store'
import { limitAlarm, limitStore } from './limit-store'
import { cleanedWorktrees } from './cleaned-worktrees'
import { accountWaits } from './account-wait'
import { boundTo, laneStarts } from './lane-starts'
import { ticketHalts } from './ticket-halt'
import { ticketLanes } from './ticket-lanes'

/** So lange sammelt der Wächter Meldungen, bevor er liest. */
const COLLECT_MS = 150

/**
 * Ein beobachteter Ordner: seine Fenster, seine Lesung, der zuletzt gemeldete
 * Stand und wie der Wecker für die nächste Frist abgesagt wird (`wake`).
 */
interface Folder {
  endLock?: (() => void) | undefined
  readonly environmentPath: AbsolutePath
  readonly pages: Map<ConnectionId, Connection>
  /** Die Fenster mit offenem Dialog „Autopilot“ (Q47): Solange eines da ist, liest der Wächter auch ausgeschaltet. */
  readonly dialogs: Set<ConnectionId>
  /** Der gespeicherte Schalter, hier gehalten: Die Meldungen der Sessions kommen oft, auch ausgeschaltet. */
  on: boolean
  /** Der Fingerabdruck der Sessions der letzten Lesung oder Meldung; `undefined` vor der ersten. */
  print: string | undefined
  readonly reader: ReturnType<typeof syncReader>
  readonly sync: ReturnType<typeof syncSchedule>
  readonly follower: Follower
  state: AutopilotView | undefined
  sent: string
  wake?: Wake | undefined
  /** Weckt, wenn das Limit des Kontos endet (mehrere-konten/10). */
  readonly alarm: ReturnType<typeof limitAlarm>
  /** Eine Lesung scheiterte zuletzt: Das Protokoll nennt es einmal, bis eine gelingt. */
  failing: boolean
}

/** Ein Start: über „Erneut starten“ oder von der Automatik, mit seinen Einstellungen. */
type Launch = { manual: boolean; settings: TicketStartSettings }

/** Die Wächter aller Ordner, einmal im Zusammenbau angelegt. */

export function createAutopilot(deps: AutopilotDependencies) {
  const { log, now } = deps
  const later = deps.later ?? afterTimeout
  /** Alle Maps je Ordner unter `folderKey`: Fenster und Sessions schreiben denselben Ordner verschieden. */
  const keyOf = (environmentPath: string): string => folderKey(environmentPath, deps.platform)
  const store = limitStore(guardStore(deps.store, deps.locks, keyOf), deps.limitOf, now, keyOf)
  const folders = new Map<string, Folder>()
  const startsOf = folderStarts(keyOf)
  const accounts = accountWaits({
    ask: (root) => deps.accountNeed?.(root, store.config(root)),
    active: (root) => !!folders.get(keyOf(root))?.on,
    changed: (root) => touch(root),
    ...{ keyOf, later, log }
  })

  const wake = waker({ ...deps, store }, later, touch)
  const checkGone = cleanedWorktrees(deps, startsOf, read)
  const look = watcherRead(deps, remember, (root) => folders.get(keyOf(root)))
  const enforceLimit = timeLimit(deps, store)
  const lanes = ticketLanes({ ...deps, keyOf, startsOf, touch })
  const laneOf = (root: AbsolutePath, { increments }: Look) => laneStarts((one) => lanes.turnOf(root, one), increments)
  const halts = ticketHalts(deps, store, lanes, (root) => !!accounts.need(root))

  /** Der Stand mit den Läufen des Ordners, wie die Fenster ihn bekommen. */
  const withRuns = (environmentPath: AbsolutePath, state: AutopilotState): AutopilotView => ({
    ...state,
    ...(store.busy(environmentPath) && { runningHeadless: true }),
    runs: runsView(deps.runs.runs(environmentPath))
  })

  function show(environmentPath: AbsolutePath, found: AutopilotState): void {
    const folder = folders.get(keyOf(environmentPath))
    if (!folder) return
    const [syncProblem, account] = [folder.sync.problem(), accounts.need(environmentPath)]
    const state = withRuns(environmentPath, { ...found, syncProblem, account })
    folder.state = state
    const text = JSON.stringify(state)
    if (text === folder.sent) return
    folder.sent = text
    for (const page of folder.pages.values()) if (!page.isClosed()) deps.publish(page, state)
  }

  async function currentQueue(environmentPath: AbsolutePath, prior: Look, path: string) {
    const fresh = await look(environmentPath)
    const current = store.config(environmentPath)
    if (store.refuses(environmentPath, path)) return undefined
    if (!fresh || !current.on || store.memory(environmentPath).paused) return undefined
    if (!sameTarget(path, prior.increments, fresh.increments)) return
    const ticket = boundTo(path, fresh.increments)
    if (lanes.refuses(environmentPath, ticket)) return undefined
    const runs = deps.runs.runs(environmentPath)
    const queue = holdAtLimit(queueFor(fresh, current, path), runs)
    const leads = lanes.turnOf(environmentPath, ticket) === 'first'
    const work = { runs, starting: startsOf(environmentPath).starting }
    return laneOf(environmentPath, fresh).limit(queue, leads, work, path)
  }

  function pendingTickets(folder: Folder | undefined, candidates: string[], synced: boolean) {
    return folder && deps.sync ? folder.sync.pick(candidates, synced) : candidates
  }

  /** Entscheidet nach einer Lesung: Gedächtnis aufräumen, starten, Stand melden. */
  function decide(environmentPath: AbsolutePath, found: Look | undefined, synced: boolean): void {
    const config = store.config(environmentPath)
    if (store.busy(environmentPath)) {
      lanes.ready(environmentPath, [])
      return show(environmentPath, unknownState(config, store.memory(environmentPath), new Set()))
    }
    let memory = store.memory(environmentPath)
    const folder = folders.get(keyOf(environmentPath))
    folder?.alarm.set(memory.limit)
    const starts = startsOf(environmentPath)
    const { starting } = starts
    // Ohne Lesung (Board mit Problem, Worktrees nicht gemeldet) oder ohne Inkrementplan liest erst die nächste Meldung
    // von Board oder Worktrees wieder, nicht jede Meldung der Sessions mit gleichem Fingerabdruck
    // (always-on-agents/12); ist ein Lauf offen, auch der Wecker seiner Zeitgrenze.
    if (!found || found.planMissing) {
      if (folder) wake.retry(folder)
      return show(environmentPath, unknownState(config, memory, starting))
    }
    // Auch den Schalter: Die Sperre kann der Stopp an der Grenze genommen haben, bevor `store.watch` ihre Freigabe sah.
    if (folder) Object.assign(folder, { failing: false, on: config.on })
    const { snapshot, sessions, seenSince } = found
    // Erst die an der Grenze gestoppten Tickets zurückhalten: Sie sollen keinen Platz ihres PRs belegen.
    const before = deps.runs.runs(environmentPath)
    const all = holdAtLimit(queueFor(found, config), before)
    const lane = laneOf(environmentPath, found)
    const queue = lane.limit(all, lane.leads(all, { ...starts, memory }), { runs: before, starting })
    const settling = stillSettling(starts.settling, queue, now(), { sessions, gone: [...starts.gone] })
    starts.settling = settling
    const waiting = stillWaiting(starts.waiting, queue, now())
    starts.waiting = waiting
    starts.held = starts.held.filter(({ until }) => now() < until)
    const waits = [...settling, ...waiting, ...starts.held, ...(queue.remote ?? [])]
    if (folder) wake.set(folder, [...waits, ...halts.deadlines(environmentPath, found)])
    deps.runs.update(environmentPath, (runs) =>
      observedRuns(runs, {
        ...found,
        tickets: snapshot.tickets,
        pending: [...starting, ...settling.map(({ ticket }) => ticket), ...snapshot.unreadable],
        stuck: queue.stuck.map(({ ticket }) => ticket.path),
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
      const remaining = new Set(failures.map((failed) => failed.ticket))
      starts.gone.forEach((ticket) => {
        if (!remaining.has(ticket)) starts.gone.delete(ticket)
      })
      memory = { ...memory, failures }
      store.saveMemory(environmentPath, memory)
    }
    const holds = { limitReading: store.reading(environmentPath), account: accounts.need(environmentPath) }
    const claims = { settling, waiting, held: starts.held }
    const facts = { queue, config, memory, starting, ...claims, running, reserved, ...holds }
    const next = lane.next(facts, { sessions, runs: deps.runs.runs(environmentPath) })
    for (const ticket of pendingTickets(folder, next.starts, synced)) {
      const settings = selectedSettings(ticket, queue, config, () => currentQueue(environmentPath, found, ticket))
      if (settings)
        void store.writing(environmentPath, () =>
          bindIncrement(found.increments, ticket, settings, (options) => launch(environmentPath, ticket, options))
        )
    }
    lanes.ready(environmentPath, next.ready)
    // Solange eine alte lokale Auswahl gespeichert ist, das Angebot, sie zu übernehmen (Q109).
    const offer = selectionOffer(config.scope, snapshot.features)
    // Die Starts eben riefen schon `reserveTicket`; `facts` hält noch die Liste davor.
    show(environmentPath, { ...watchState({ ...facts, held: starts.held }), ...(offer && { selectionOffer: offer }) })
  }

  /** Speichert die Konfiguration; der Wächter liest neu und holt danach. */
  function saveConfig(environmentPath: AbsolutePath, config: AutopilotConfig): void {
    if (store.saveConfig(environmentPath, config)) return
    const folder = folders.get(keyOf(environmentPath))
    if (folder) {
      const saved = store.config(environmentPath)
      folder.on = saved.on
      folder.sync.schedule(saved)
    }
    void accounts.recheck(environmentPath)
    read(environmentPath)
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

  /** Startet ein Ticket, das kein Workflow hält; reserviert, bis Verlauf und Gedächtnis den Start kennen. */
  async function launch(environmentPath: AbsolutePath, ticket: string, options: Launch): Promise<LaunchOutcome> {
    const claim = reserveTicket(deps, startsOf(environmentPath), environmentPath, ticket)
    if ('reason' in claim) {
      read(environmentPath)
      return claim
    }
    return launchReserved(environmentPath, ticket, options).finally(() => claim.dispose())
  }

  /** Startet das reservierte Ticket, wenn das Konto geht (`account-wait.ts`), und merkt sich das Ergebnis. */
  async function launchReserved(environmentPath: AbsolutePath, ticket: string, { manual, settings }: Launch) {
    const starts = startsOf(environmentPath)
    starts.starting.add(ticket)
    lanes.tell(environmentPath)
    read(environmentPath)
    starts.gone.delete(ticket)
    starts.checked.delete(ticket)
    const run = () => deps.start(environmentPath, ticket, settings)
    const { result, held } = await accounts.start(environmentPath, ticket, manual, run)
    starts.starting.delete(ticket)
    const at = now()
    // Hielten Konto, Limit oder eine Fastlane den Start an, lief nichts: kein Fehlstart, das Ticket bleibt für danach.
    const refused = [store, lanes].filter((one) => one.wasRefused(environmentPath, ticket)).length > 0
    if ((!refused && !held) || !('reason' in result)) {
      store.saveMemory(environmentPath, afterStart(store.memory(environmentPath), ticket, result, { now: at, manual }))
      deps.runs.update(environmentPath, (runs) =>
        startedRun(runs, ticket, result, { now: at, manual, pullRequest: settings.pullRequest })
      )
      if ('failure' in result && result.failure === 'rate-limited') store.reached(environmentPath)
    }
    if (!('reason' in result)) {
      starts.settling = [...starts.settling, { ticket, sessionId: result.sessionId, until: at + SETTLE_MS }]
    } else if (result.worktree !== undefined || result.reason === 'no-window') {
      // Bis Git den Worktree meldet; ohne Fenster eine Weile kein neuer Versuch (der Wächter endet ohnehin).
      starts.waiting = [...starts.waiting, { ticket, until: at + SETTLE_MS }]
    }
    read(environmentPath)
    return result
  }

  /**
   * Liest der Wächter gerade? An, ein Fenster hat den Dialog offen (Q47), oder ein Lauf ist offen: Seine Grenze gilt
   * auch ausgeschaltet. Vor der ersten Lesung steht er nur im gespeicherten Verlauf (laufgrenzen/05).
   */
  const watching = (folder: Folder): boolean =>
    folder.on || folder.dialogs.size > 0 || hasOpenRun(folder.state?.runs ?? deps.runs.runs(folder.environmentPath))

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
   * solange Agents arbeiten): neu lesen nur bei geändertem Fingerabdruck (Q47). Zu ihm gehört, worauf ihre
   * Läufe warten (`waitsOf`): Endet ein Warten ohne Fortsetzen, bleibt die Liste gleich, der Lauf aber nicht (I9).
   */
  async function sessionsListed(environmentPath: string): Promise<void> {
    const folder = folders.get(keyOf(environmentPath))
    if (!folder || !watching(folder)) return
    let print: string
    try {
      const sessions = await deps.sessionsOf(folder.environmentPath)
      print = printOf(sessions, await waitsOf(deps, folder.environmentPath))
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
    folder.endLock?.()
    folder.wake?.cancel()
    folder.alarm.close()
    accounts.clear(folder.environmentPath)
    folder.sync.close()
    folder.follower.close()
    if (folders.get(key) === folder) folders.delete(key)
  }

  function createFolder(environmentPath: AbsolutePath): Folder {
    const sync = syncSchedule(later, () => read(environmentPath))
    const config = () => store.config(environmentPath)
    /** Noch dieser Wächter: Das Fenster kann während einer Lesung schließen und neu öffnen. */
    const live = () => folders.get(keyOf(environmentPath))?.sync === sync
    const reader = syncReader(deps, environmentPath, () => live() && config().on)
    let synced = false
    const watchedSince = now()
    return {
      sync,
      reader,
      environmentPath,
      pages: new Map(),
      dialogs: new Set(),
      on: store.config(environmentPath).on,
      print: undefined,
      state: undefined,
      sent: '',
      alarm: limitAlarm(now, later, () => touch(environmentPath)),
      failing: false,
      follower: follow<Look | undefined>({
        read: async () => {
          synced = await sync.beforeRead(() => store.writing(environmentPath, reader.run), config)
          const found = await look(environmentPath, 'without-plan')
          const current = await enforceLimit(environmentPath, found, { since: watchedSince, live })
          return halts.follow(environmentPath, current, live)
        },
        same: () => false,
        publish: (found) => decide(environmentPath, found, synced),
        collectMs: deps.collectMs ?? COLLECT_MS,
        // Einmal ins Protokoll, bis eine Lesung gelingt; erst eine Meldung von Board, Worktrees oder eine
        // geänderte Session liest wieder, nicht jede Meldung der Sessions (always-on-agents/12).
        failed: (error) => {
          const folder = folders.get(keyOf(environmentPath))
          if (folder) wake.retry(folder)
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
      const current = folder
      folder.endLock = store.watch(environmentPath, () => {
        const config = store.config(environmentPath)
        current.sync.schedule(config)
        current.on = config.on
        read(environmentPath)
      })
      const config = store.config(environmentPath)
      folder.sync.schedule(config)
      folder.on = config.on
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
    selectPr: createPrSelection({ store, look, startsOf, launch, now, runs: deps.runs }),
    attach,
    /** Board oder Worktrees des Ordners haben sich geändert: neu lesen, wenn er gerade liest. */
    touch,
    /** Über das Limit eines Kontos ist etwas Neues bekannt (mehrere-konten/10). */
    limitsChanged: () => folders.forEach((folder) => touch(folder.environmentPath)),
    /** An den Konten hat sich etwas geändert, etwa eine Anmeldung (mehrere-konten/04, 08). */
    accountsChanged: () => folders.forEach((folder) => void accounts.recheck(folder.environmentPath)),
    sessionsListed,
    /** Ein Fenster öffnet oder schließt den Dialog „Autopilot“ (Q47); Öffnen liest sofort. */
    dialog(environmentPath: AbsolutePath, page: Connection, open: boolean): void {
      // Zu: in jedem Ordner, falls das Fenster inzwischen einen anderen zeigt.
      if (!open) return folders.forEach((folder) => folder.dialogs.delete(page.id))
      attach(environmentPath, page)
      folders.get(keyOf(environmentPath))?.dialogs.add(page.id)
      void accounts.recheck(environmentPath)
      read(environmentPath)
    },
    /** Der Stand für den Dialog; ohne Wächter aus dem Gespeicherten. */
    stateOf: (environmentPath: AbsolutePath): AutopilotView =>
      folders.get(keyOf(environmentPath))?.state ??
      withRuns(
        environmentPath,
        unknownState(store.config(environmentPath), store.memory(environmentPath), startsOf(environmentPath).starting)
      ),
    configOf: (environmentPath: AbsolutePath): AutopilotConfig => store.config(environmentPath),
    /** Dialog und Abschnitt Autopilot (app-rahmen/89): speichert, der Wächter liest neu und holt danach. */
    saveConfig,
    /** „Auswahl ins Repo übernehmen“ (Q109): markiert die Features der lokalen Auswahl, dann fällt sie weg. */
    adoptSelection: (environmentPath: AbsolutePath): Promise<AdoptOutcome> =>
      adoptSelection({
        config: () => store.config(environmentPath),
        features: async () => {
          const board = await deps.boardOf(environmentPath, (await deps.workflowConfigOf(environmentPath)).root)
          return board.problem ? undefined : board.features
        },
        mark: (features) => deps.markFeatures(environmentPath, features),
        save: (config) => saveConfig(environmentPath, config)
      }),
    /** „Fortsetzen“: hebt „angehalten“ (Q14) und das Warten auf ein Limit ohne Zeitpunkt auf. */
    resume(environmentPath: AbsolutePath): void {
      store.saveMemory(environmentPath, resumed(store.memory(environmentPath), now()))
      read(environmentPath)
    },
    /** Wer hält das Ticket? Für den Anspruch der Workflow-Auslöser (workflows/28). */
    ticketHeld: ticketHolder(deps, { folder: (root) => folders.get(keyOf(root)), elsewhere: store.elsewhere }),
    /** Der Platz des Ordners an der Fastlane des Rechners (workflows/89). */
    ticketLane: lanes.connect,
    retry: manualRetry({ look, startsOf, launch, store, platform: deps.platform }),
    dispose(): void {
      for (const [key, folder] of [...folders]) close(key, folder)
    }
  }
}

export type Autopilot = ReturnType<typeof createAutopilot>
