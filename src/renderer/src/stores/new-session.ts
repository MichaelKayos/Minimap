import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import type { DiscardIncompleteReason } from '../../../shared/git/incomplete-worktree'
import type { NewSessionRequest } from '../../../shared/new-session'
import type { PaneId } from '../../../shared/pane'
import type { SessionProgress } from '../../../shared/session-progress'
import type { TerminalSize } from '../../../shared/terminal'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { confirmsInTerminal, startsAnyway, type Failure } from '../../../shared/failure'
import { m } from '../composables/use-i18n'
import { readableFailure } from '../errors/readable-error'
import { reportError } from '../errors/report-error'
import * as steps from '../sessions/start-steps'
import type { DialogPreset, SessionLink } from '../sessions/dialog-preset'
import { useDialogsStore } from './dialogs'
import { useDrawerStore } from './drawer'
import { useNoticesStore } from './notices'
import { useStartupStore } from './startup'
import { useTerminalsStore, type NewSessionState, type SessionPlacement } from './terminals'
import { sameContent, type Pane } from '../frame/layout'
import { useViewStore, type DropTarget } from './view'
import { followCommands } from '../menus/window-commands'
import type { SessionId } from '../../../shared/brands'
import { retryRequest, withSetup } from '../sessions/new-session-form'
import { cancelled, cancelling, settled } from '../sessions/start-cancel'
import type { SetupOrigin } from '../../../shared/git/worktree-setup'

/** Ergebnis von `startInBackground`. */
type BackgroundStart =
  | { kind: 'started'; sessionId: SessionId }
  | { kind: 'failed'; message: string }
  /** Claude Code will eine Bestätigung: Der Start ist im Vollbild, dort fragt es. */
  | { kind: 'confirm' }
  /** Ein Dialog ist offen oder ein anderer Start läuft im Vollbild: Nichts gestartet. */
  | { kind: 'busy' }
  /** Der Worktree steht halb (worktree-management/17): Der Start ist im Vollbild, mit „Entfernen“ und „Erneut anlegen“. */
  | { kind: 'incomplete' }

/**
 * Was „Erneut versuchen“ nur im Vollbild zeigt, statt es zu versuchen: „Trotzdem
 * starten“ nach der Vorbereitung, und beim halb angelegten Worktree „Entfernen“
 * und „Erneut anlegen“ (worktree-management/17).
 */
const onlyInFullscreen = (failure: Failure): boolean => startsAnyway(failure) || failure.kind === 'worktree-incomplete'

type StartDestination = Pick<NewSessionState, 'placement' | 'onStarted'>

/**
 * Der Stand nach einem gescheiterten Start: der Fehler im Schritt, oder die
 * Frage nach den Befehlen der Vorbereitung (Q34), die erst nach Zustimmung
 * laufen, oder der halb angelegte Worktree (worktree-management/17); dazu
 * Git's erste Zeile, wenn Anlegen scheiterte.
 */
function failedStart(
  current: NewSessionState,
  result: {
    failure: Failure
    setup?: string[] | undefined
    setupOrigins?: SetupOrigin[] | undefined
    incomplete?: string | undefined
    gitMessage?: string | undefined
  },
  now: number
): NewSessionState {
  const asks = result.failure.kind === 'setup-approval' ? result.setup : undefined
  const incomplete = result.failure.kind === 'worktree-incomplete' ? result.incomplete : undefined
  const from = settled(current.build)
  const failed = incomplete ? steps.incomplete(from, result.failure.message, now) : stopped(from, result.failure, now)
  const build = asks
    ? withOrigins(steps.ask(from, asks, now), result.setupOrigins)
    : steps.withGitMessage(failed, result.gitMessage)
  return { ...current, inTerminal: false, failure: result.failure, build, setup: asks, incomplete }
}

/**
 * Abgebrochen (worktree-management/19) heißt der Schritt „abgebrochen“, sonst
 * scheitert er. Bei der Vorbereitung steht der Worktree: Kam der Abbruch, als
 * er gerade fertig war, gilt das Kopieren als abgebrochen.
 */
function stopped(build: steps.Build, failure: Failure, now: number): steps.Build {
  if (failure.kind === 'worktree-cancelled') return cancelled(build, failure.message, now)
  if (failure.kind !== 'preparation-cancelled') return steps.fail(build, failure.message, now)
  return cancelled(steps.reach(build, 'copying', now), failure.message, now)
}

/** Ein Fortschritt aus dem Hauptprozess im Aufbau: Ausgabe, Meldung zum Kopieren (worktree-management/25) oder Schritt. */
function progressed(build: steps.Build, progress: Exclude<SessionProgress, { kind: 'stop' }>, now: number) {
  if (progress.kind === 'output') return steps.addOutput(build, progress.text)
  if (progress.kind === 'copy') return steps.noteCopy(build, progress.note, now)
  return steps.reach(build, steps.stepOfPhase[progress.phase], now)
}

/** Woher die Befehle der Rückfrage kommen (worktree-management/19); ohne Angabe bleibt alles. */
const withOrigins = (build: steps.Build, setupOrigins: SetupOrigin[] | undefined): steps.Build =>
  setupOrigins ? { ...build, setupOrigins } : build

/**
 * Der Start einer neuen Session: aus dem Dialog, als Schnellstart oder aus dem
 * Board. Den Stand der neuen Session und ihren Aufbau hält der
 * Terminals-Store; der Start ist aus ihm gezogen (technik/136).
 */
export const useNewSessionStore = defineStore('newSession', () => {
  const terminals = useTerminalsStore()
  const view = useViewStore()
  const dialogs = useDialogsStore()
  /** Ohne Claude Code öffnen Start und Fortsetzen das Fenster zur Fehlerbehebung (app-rahmen/32). */
  const startup = useStartupStore()
  const notices = useNoticesStore()
  let requestId = 0
  /** „Entfernen“ oder „Erneut anlegen“ beim halb angelegten Worktree läuft (worktree-management/17). */
  let removingIncomplete = false
  /** Leere Felder, in denen gerade eine neue Session startet („Neue Session“ im Feld). */
  const startingPanes = shallowReactive(new Set<PaneId>())
  /** Verknüpft eine gestartete Session mit ihrem Ticket (Workflow-Board). */
  let linkTicket: ((link: SessionLink, sessionId: SessionId) => void) | undefined
  function onTicketSessionStarted(link: (link: SessionLink, sessionId: SessionId) => void): void {
    linkTicket = link
  }
  /**
   * Der Schnellstart aus Menü und Kürzel: `true`, wenn ihn der Schalter
   * „Worktree“ der freien Session übernommen hat (worktree-management/05).
   */
  let quickStartInWorktree: (() => boolean) | undefined
  function onQuickStart(route: () => boolean): void {
    quickStartInWorktree = route
  }

  /**
   * Der Start im Vollbild. Eine offene Anordnung kommt hinter das Raster
   * (app-rahmen/43), statt zu gehen: Dateien und Canvas behalten ihre
   * Änderungen, und die Session bekommt danach ein Feld darin (`launch`).
   */
  function showNewSession(state: NewSessionState): void {
    terminals.newSession = state
    void view.navigate([{ type: 'park' }, { type: 'starting' }])
  }

  function isStarting(): boolean {
    return !!terminals.newSession && terminals.newSession.failure === undefined
  }

  /**
   * Startet eine neue Session, mit `request` aus dem Dialog, ohne als
   * Schnellstart. Mit offener Anordnung bekommt sie ein Feld neben dem aktiven
   * (terminal/35), sonst zeigt sie sich im Vollbild. Läuft schon ein Start im
   * Vollbild, kommt nur er wieder nach vorn.
   */
  function startNewSession(request?: NewSessionRequest, ticket?: SessionLink): Promise<void> {
    if (!startup.requireClaude()) return Promise.resolve()
    // Eine offene Anordnung bleibt: Die neue Session bekommt ein neues Feld neben dem aktiven (terminal/35).
    // Ein neuer Worktree zeigt seine Vorbereitung im Vollbild, mit Ausgabe und „Trotzdem
    // starten“ (worktree-management/06); die Anordnung ist so lange beiseitegelegt, danach
    // kommt die Session wie beim Schnellstart in ein Feld darin.
    if ((view.layout || view.arrangement?.fixed) && request?.worktree?.kind !== 'new')
      return startBeside(request, ticket)
    // Ohne gezeigte Anordnung verlässt keine Datei ihr Feld: Eine behaltene bleibt, wie sie ist (app-rahmen/43).
    return startNewSessionNow(request, ticket)
  }

  async function startNewSessionNow(
    request?: NewSessionRequest,
    ticket?: SessionLink,
    { placement, onStarted }: StartDestination = {}
  ): Promise<void> {
    // Der offene Dialog startet nur über sich selbst. Während „Umbenennen“
    // offen ist, wechselt nichts darunter.
    if (dialogs.busy()) return
    dialogs.close('search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    const reserve = !placement && !onStarted && request?.worktree?.kind === 'new' && view.arrangement?.fixed
    const destination = reserve ? await reserveFixed() : placement
    if (reserve && !destination) return
    const state: NewSessionState = {
      requestId: ++requestId,
      request,
      ticket,
      placement: destination,
      ...(onStarted && { onStarted }),
      build: steps.startBuild(performance.now(), request)
    }
    showNewSession(state)
    await launch(state)
  }

  /**
   * Ein Start in einem neuen Worktree, dessen Auftrag erst `prepare` fertig macht
   * (worktree-management/21): Der Aufbau steht sofort da, „Worktree wird
   * angelegt“ läuft, solange `prepare` Basis und Namen liest. Scheitert das,
   * scheitert der Schritt; „Erneut versuchen“ beginnt von vorn.
   */
  async function startPrepared(
    prepare: () => Promise<{ request: NewSessionRequest } | { failure: Failure }>,
    ticket?: SessionLink
  ): Promise<void> {
    if (!startup.requireClaude() || dialogs.busy()) return
    dialogs.close('search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    const startedAt = performance.now()
    const state: NewSessionState = {
      requestId: ++requestId,
      ticket,
      build: steps.startBuild(startedAt, { worktree: { kind: 'new' } }),
      again: () => startPrepared(prepare, ticket)
    }
    showNewSession(state)
    const prepared = await prepare().catch((error: unknown) => ({ failure: readableFailure(error) }))
    if (terminals.newSession?.requestId !== state.requestId) return
    // „Abbrechen“, bevor ein Start im Hauptprozess lief (worktree-management/19): kein Worktree, kein Start.
    if (terminals.newSession.build.cancelling) {
      const failure: Failure = { kind: 'worktree-cancelled', message: m().start.steps.cancelled.worktree }
      return showNewSession(failedStart(terminals.newSession, { failure }, performance.now()))
    }
    if ('failure' in prepared) return showNewSession(failedStart(state, prepared, performance.now()))
    // Mit dem Auftrag kennt der Aufbau auch die Vorbereitung; seine Uhr läuft seit dem Klick.
    const { request } = prepared
    const launched: NewSessionState = {
      requestId: state.requestId,
      request,
      ticket,
      build: steps.startBuild(startedAt, request)
    }
    terminals.newSession = launched
    await launch(launched)
  }

  /** Startet und zeigt danach die Session oder den Fehler. */
  async function launch(state: NewSessionState, terminal?: TerminalSize): Promise<void> {
    const result = await api.newSession
      .start({ request: state.request, requestId: state.requestId, terminal })
      .catch((error: unknown) => ({ ok: false as const, failure: readableFailure(error) }))
    const shown = terminals.newSession?.requestId === state.requestId ? terminals.newSession : state
    const current = { ...shown, request: retryRequest(shown.request, result) }
    // Verlangt Claude Code eine Bestätigung, geht es gleich ins Terminal: Dort
    // fragt es selbst. Scheitert schon der Start im Terminal, bleibt der Fehler.
    // Wie ein Fehler kommt die Frage nach vorn, auch wenn man woanders ist. Der
    // Schritt „Session gestartet“ läuft dabei weiter.
    if (
      !result.ok &&
      confirmsInTerminal(result.failure) &&
      !terminal &&
      terminals.newSession?.requestId === state.requestId
    ) {
      return showNewSession({ ...current, requestId: ++requestId, inTerminal: true })
    }
    // Auch wenn man inzwischen woanders ist: Sonst ginge der Fehler verloren.
    if (!result.ok) return showNewSession(failedStart(current, result, performance.now()))
    // Die Schritte bleiben stehen: Das Terminal setzt sie fort, auch eines, das
    // die Session schon im Hintergrund angehängt hat.
    terminals.builds.set(
      result.sessionId,
      steps.continueWith(current.build, terminals.builds.get(result.sessionId), performance.now())
    )
    terminals.newSession = undefined
    // Vielleicht hat sie schon ein Terminal, weil sie im Hintergrund läuft.
    terminals.add(result.sessionId)
    if (current.onStarted) current.onStarted(result.sessionId)
    else showStartedSession(result.sessionId, current.placement)
    // Erst jetzt: Abbruch oder Fehler lassen das Ticket, wie es ist.
    if (current.ticket) linkTicket?.(current.ticket, result.sessionId)
  }

  function showStartedSession(id: SessionId, placement: SessionPlacement | undefined): void {
    if (!view.newSessionShown) return
    if (!placement) {
      // Freie Anordnungen bekommen wie bisher ein neues Feld (terminal/35).
      if (view.parked) terminals.show(id)
      else terminals.activate(id)
      return
    }
    if (slotAvailable(placement)) return void view.fillPane(placement.pane, { kind: 'session', id, reading: false })
    // Der bestätigte Platz ist inzwischen belegt oder geschlossen. Die Session läuft im Hintergrund.
    if (view.parked) void view.unpark()
    else void view.park()
  }

  /**
   * Startet eine Schnellstart-Session, ohne die Ansicht zu wechseln: für
   * `startInPane`. Verlangt Claude Code eine Bestätigung, kommt der Start doch
   * ins Vollbild, weil es dort selbst fragt (`confirm`). Läuft gerade ein Start
   * im Vollbild oder ist ein Dialog offen, bleibt es bei dem: `busy`.
   */
  async function startInBackground(
    wanted: () => boolean,
    request?: NewSessionRequest,
    ticket?: SessionLink,
    destination: StartDestination = {}
  ): Promise<BackgroundStart> {
    const state: NewSessionState = {
      requestId: ++requestId,
      request,
      build: steps.startBuild(performance.now(), request)
    }
    const result = await api.newSession
      .start({ request, requestId: state.requestId })
      .catch((error: unknown) => ({ ok: false as const, failure: readableFailure(error) }))
    if (!result.ok) {
      if (result.failure.kind === 'worktree-incomplete') return showIncomplete({ ...state, ticket }, result)
      if (!confirmsInTerminal(result.failure)) return { kind: 'failed', message: result.failure.message }
      if (!wanted() || dialogs.busy() || isStarting()) return { kind: 'busy' }
      // Das Vollbild legt die Anordnung nur beiseite: Es verlässt kein Feld, also fragt nichts.
      if (destination.onStarted) useDrawerStore().closeRightDrawer()
      showConfirmInTerminal(retryRequest(request, result), ticket, destination)
      return { kind: 'confirm' }
    }
    terminals.builds.set(
      result.sessionId,
      steps.continueWith(state.build, terminals.builds.get(result.sessionId), performance.now())
    )
    terminals.add(result.sessionId)
    return { kind: 'started', sessionId: result.sessionId }
  }

  /** Schnellstart für die rechte Seitenleiste. Nur bei einer Rückfrage wechselt der Hauptbereich. */
  async function startForSidebar(place: (id: SessionId, confirmed: boolean) => void): Promise<void> {
    if (!startup.requireClaude() || dialogs.busy() || isStarting()) return
    const workspaceShown = view.view.kind === 'open'
    const started = await startInBackground(() => true, undefined, undefined, {
      onStarted: (id) => {
        if (view.newSessionShown) void (workspaceShown ? view.unpark() : view.navigate({ type: 'leave' }))
        place(id, true)
      }
    })
    if (started.kind === 'failed') notices.showNotice(m().environment.pane.startFailed, started.message)
    if (started.kind === 'started') place(started.sessionId, false)
  }

  /**
   * „In Minimap bestätigen“: derselbe Start noch einmal, diesmal in einem
   * Terminal im Vollbild. Claude Code fragt dort selbst, der Nutzer antwortet.
   * Los geht es, sobald das Terminal seine Größe kennt (`startInTerminal`).
   */
  function confirmNewSession(): void {
    const failed = terminals.newSession
    if (!failed?.failure || !confirmsInTerminal(failed.failure) || dialogs.busy()) return
    showConfirmInTerminal(failed.request, failed.ticket, {
      placement: failed.placement,
      onStarted: failed.onStarted
    })
  }

  /** Derselbe Start im Terminal der App im Vollbild, wo Claude Code selbst nach der Bestätigung fragt. */
  function showConfirmInTerminal(
    request: NewSessionRequest | undefined,
    ticket: SessionLink | undefined,
    { placement, onStarted }: StartDestination = {}
  ): void {
    const now = performance.now()
    const build = steps.reach(steps.startBuild(now, request), 'started', now)
    showNewSession({
      requestId: ++requestId,
      request,
      ticket,
      placement,
      ...(onStarted && { onStarted }),
      inTerminal: true,
      build
    })
  }

  function startInTerminal(size: TerminalSize): void {
    const state = terminals.newSession
    if (state?.inTerminal && !state.failure) void launch(state, size)
  }

  /**
   * „Neue Session“ im leeren Feld (app-rahmen/38): ein Schnellstart, der die
   * Anordnung stehen lässt. Die Session kommt in das Feld, sobald sie ihre ID
   * hat; ihre Schritte setzt das Terminal dort fort. Verlangt Claude Code eine
   * Bestätigung, geht es ins Vollbild, weil es dort selbst fragt.
   */
  async function startInPane(pane: PaneId): Promise<void> {
    if (!startup.requireClaude() || dialogs.busy() || isStarting() || startingPanes.has(pane)) return
    if (!view.arrangementPanes.some(({ id, content, locked }) => id === pane && !content && !locked)) return
    const placement = view.arrangement?.fixed ? { pane, owner: view.restorations } : undefined
    await startInto(pane, undefined, undefined, placement)
  }

  /**
   * Eine neue Session (Schnellstart oder Dialog) in der offenen Anordnung
   * (terminal/35): Ein leeres aktives Feld nimmt sie auf, sonst entsteht neben
   * dem aktiven ein neues, leeres Feld, das den Start zeigt. Nichts verlässt
   * ein Feld, also fragt nichts. Kommt die Session nicht, geht das neue Feld
   * wieder, solange es leer ist.
   */
  function startBeside(request?: NewSessionRequest, ticket?: SessionLink): Promise<void> {
    if (view.arrangement?.fixed) return startFixed(undefined, request, ticket)
    const active = view.activePane
    if (active === undefined || startingPanes.has(active)) return Promise.resolve()
    return startPlaced(
      () => {
        if (view.active?.content === undefined) return { pane: active, fresh: false }
        void view.navigate({ type: 'split', edge: view.side() })
        return { pane: view.activePane!, fresh: true }
      },
      request,
      ticket
    )
  }

  /**
   * „Neue Session“ im Fenster „Daneben“ (terminal/56): derselbe Schnellstart,
   * mit derselben Sperre ohne Claude Code, aber im neuen Feld an der Seite
   * `target` des Feldes, aus dem das Fenster kam, oder am äußeren Rand.
   */
  function startAt(target: DropTarget): Promise<void> {
    if (!startup.requireClaude()) return Promise.resolve()
    if (view.arrangement?.fixed) return startFixed(target)
    return startPlaced(() => {
      const pane = view.splitAt(target)
      return pane === undefined ? undefined : { pane, fresh: true }
    })
  }

  async function startFixed(target?: DropTarget, request?: NewSessionRequest, ticket?: SessionLink): Promise<void> {
    if (dialogs.busy() || isStarting()) return
    const placement = await reserveFixed(target)
    if (placement) await startInto(placement.pane, request, ticket, placement)
  }

  async function reserveFixed(target?: DropTarget): Promise<SessionPlacement | undefined> {
    const owner = view.restorations
    const label = m().environment.pane.newSession
    const pane = await view.placeFixed({ label, ...(target && { target }) })
    if (pane === undefined || startingPanes.has(pane)) return undefined
    const placement = { pane, owner }
    return slotAvailable(placement) ? placement : undefined
  }

  function slotAvailable({ pane, owner }: SessionPlacement): boolean {
    return (
      owner === view.restorations &&
      view.arrangementPanes.some(({ id, content, locked }) => id === pane && !content && !locked)
    )
  }

  /**
   * Startet im Feld, das `place` gibt: ein schon leeres oder ein neues
   * (`fresh`). Kommt die Session nicht, geht ein neues Feld wieder, solange es
   * leer ist. Ohne Feld von `place` startet nichts.
   */
  async function startPlaced(
    place: () => { pane: PaneId; fresh: boolean } | undefined,
    request?: NewSessionRequest,
    ticket?: SessionLink
  ): Promise<void> {
    if (dialogs.busy()) return
    dialogs.close('search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    const placed = place()
    if (!placed) return
    const { pane, fresh } = placed
    await startInto(pane, request, ticket)
    // Auch hinter dem Raster: Die Anordnung kann inzwischen behalten sein.
    const left = view.arrangementPanes.find(({ id }) => id === pane)
    if (fresh && left && left.content === undefined && view.arrangementPanes.length > 1)
      void view.navigate({ type: 'close', pane }, { ask: false })
  }

  /** Startet im Hintergrund; das Feld zeigt die Session, sobald sie ihre ID hat. */
  async function startInto(
    pane: PaneId,
    request?: NewSessionRequest,
    ticket?: SessionLink,
    placement?: SessionPlacement
  ): Promise<void> {
    const shownIn = (): Pane | undefined => view.arrangementPanes.find(({ id }) => id === pane)
    const origin = shownIn()
    const owner = view.restorations
    const wanted = (): boolean =>
      owner === view.restorations && !!shownIn() && sameContent(shownIn()?.content, origin?.content)
    startingPanes.add(pane)
    const started = await startInBackground(wanted, request, ticket, { placement })
    startingPanes.delete(pane)
    if (started.kind === 'failed') notices.showNotice(m().environment.pane.startFailed, started.message)
    if (started.kind !== 'started') return
    // Erst jetzt: Abbruch oder Fehler lassen das Ticket, wie es ist.
    if (ticket) linkTicket?.(ticket, started.sessionId)
    // Nur wenn das Feld noch da ist, auch hinter dem Raster, und zeigt, was es beim Start zeigte; sonst läuft die Session weiter, ohne ein Feld zu nehmen.
    if (wanted()) {
      terminals.replaceWithSession(pane, started.sessionId)
    }
  }

  /**
   * Ein Start im Hintergrund, dessen Worktree halb steht (worktree-management/17):
   * ins Vollbild, dort „Entfernen“ und „Erneut anlegen“; nie ein neuer Versuch
   * daneben. Ist das Vollbild belegt, bleibt es bei der Meldung im Feld.
   */
  function showIncomplete(
    state: NewSessionState,
    result: { failure: Failure; incomplete?: string | undefined; gitMessage?: string | undefined }
  ): BackgroundStart {
    if (dialogs.busy() || isStarting()) return { kind: 'failed', message: result.failure.message }
    showNewSession(failedStart(state, result, performance.now()))
    return { kind: 'incomplete' }
  }

  /** Bringt die startende oder gescheiterte neue Session ins Vollbild. */
  function showStarting(): void {
    if (terminals.newSession) showNewSession(terminals.newSession)
  }

  /**
   * „Erneut versuchen“: mit derselben Eingabe wie beim gescheiterten Start. Nach
   * einer gescheiterten Vorbereitung (etwa von der Kachel) erst ins Vollbild: Dort
   * entscheidet der Nutzer zwischen „Trotzdem starten“ und „Abbrechen“ (worktree-management/06).
   */
  function retryNewSession(): Promise<void> {
    const state = terminals.newSession
    const failed = state?.failure
    if (failed && onlyInFullscreen(failed)) return Promise.resolve(showStarting())
    if (failed && state.again) return state.again()
    return startNewSessionNow(state?.request, state?.ticket, {
      placement: state?.placement,
      onStarted: state?.onStarted
    })
  }

  /**
   * „Trotzdem starten“ nach einer gescheiterten Vorbereitung (worktree-management/06)
   * und „Ohne Vorbereitung starten“ (Q34): derselbe Start im angelegten
   * Worktree, ohne Vorbereitung, auch ohne eine eben zugelassene. Die Schritte
   * bleiben stehen, der gescheiterte als übergangen.
   */
  function startAnyway(): Promise<void> {
    return relaunch(undefined, steps.startAnyway)
  }

  /** „Ausführen“ (Q34): derselbe Start im Worktree, mit genau den Befehlen, die der Aufbau zeigt. */
  function runSetup(): Promise<void> {
    const setup = terminals.newSession?.setup
    return setup ? relaunch(setup, steps.runSetup) : Promise.resolve()
  }

  /** Startet nach der Frage oder dem Scheitern der Vorbereitung neu, im Vollbild mit den Schritten von eben. */
  async function relaunch(setup: string[] | undefined, next: (build: steps.Build, now: number) => steps.Build) {
    const failed = terminals.newSession
    if (!failed?.failure || !startsAnyway(failed.failure) || dialogs.busy()) return
    const state: NewSessionState = {
      requestId: ++requestId,
      request: withSetup(failed.request, setup),
      ticket: failed.ticket,
      placement: failed.placement,
      ...(failed.onStarted && { onStarted: failed.onStarted }),
      build: next(failed.build, performance.now())
    }
    showNewSession(state)
    await launch(state)
  }

  /**
   * „Entfernen“ (`recreate: false`) und „Erneut anlegen“ beim halb angelegten
   * Worktree (worktree-management/17): erst der halbe weg, mit `--force` und
   * samt Branch, wenn der Hauptprozess frisch bestätigt, dass er ihn eben selbst
   * halb angelegt hat und der Branch keine Commits hat (Q42); dann zurück oder
   * derselbe Start noch einmal, mit demselben Namen. So entsteht nie ein
   * zweiter neben ihm. Bleibt nur der Branch, ist der Ordner trotzdem weg.
   * Verweigert es, steht der Grund mit Git's Zeile unter dem Schritt.
   */
  async function removeIncomplete(recreate: boolean): Promise<void> {
    const failed = incompleteStart()
    if (!failed) return
    removingIncomplete = true
    const removed = await removeWorktreeAt(failed.incomplete)
    removingIncomplete = false
    if (terminals.newSession?.requestId !== failed.requestId) return
    if (!removed?.ok && removed?.reason !== 'branch-kept') return refusedRemoval(failed, removed)
    if (recreate) return startNewSessionNow(failed.request, failed.ticket)
    terminals.newSession = undefined
    void terminals.back()
  }

  /** Der gescheiterte Start mit halbem Worktree, wenn gerade nichts anderes läuft. */
  function incompleteStart(): (NewSessionState & { incomplete: string }) | undefined {
    const failed = terminals.newSession
    if (failed?.incomplete === undefined || removingIncomplete || dialogs.busy()) return undefined
    return { ...failed, incomplete: failed.incomplete }
  }

  /** Git entfernte den halben Worktree nicht: der Grund, dazu Git's Zeile vom Entfernen statt der vom Anlegen. */
  function refusedRemoval(
    failed: NewSessionState,
    removed: { reason: DiscardIncompleteReason; gitMessage?: string } | undefined
  ) {
    const reason = m().start.steps.discardFailed[removed?.reason ?? 'git']
    const { gitMessage: _added, ...build } = failed.build
    terminals.newSession = {
      ...failed,
      build: steps.withGitMessage({ ...build, failure: reason }, removed?.gitMessage)
    }
  }

  /** Die Anfrage „halben Worktree verwerfen“; wirft sie, nichts. */
  async function removeWorktreeAt(path: string) {
    try {
      return await api.git.discardIncomplete({ path })
    } catch (error) {
      reportError('Halb angelegten Worktree entfernen', error)
      return undefined
    }
  }

  /**
   * „Abbrechen“ am laufenden Schritt „Worktree anlegen“, „Dateien kopieren“
   * oder „Vorbereiten“ (worktree-management/19): Der Hauptprozess bricht den
   * Start ab; sein Ergebnis zeigt den Schritt als „abgebrochen“, danach ist der
   * Start frei. Entsteht der Auftrag erst (`startPrepared`), sieht es der Store selbst.
   */
  function cancelStart(): void {
    const state = terminals.newSession
    if (!state || state.failure !== undefined || state.build.cancelling) return
    terminals.newSession = { ...state, build: cancelling(state.build) }
    if (state.again && !state.request) return
    api.newSession
      .cancel({ requestId: state.requestId })
      .catch((error: unknown) => reportError('Start abbrechen', error))
  }

  /** „Abbrechen“ nach einer gescheiterten Vorbereitung: zurück, ohne Start; der Worktree bleibt. */
  function cancelNewSession(): void {
    if (terminals.newSession?.failure === undefined) return
    terminals.newSession = undefined
    void terminals.back()
  }

  /**
   * Öffnet den Dialog über dem Raster. Während eines Starts zeigt die App nur
   * diesen: Eine Eingabe ließe sich dann nicht abschicken.
   */
  function openDialog(preset?: DialogPreset): void {
    if (dialogs.busy() || dialogs.question || !startup.requireClaude()) return
    // Mit offener Anordnung bleibt sie stehen; erst der Start bekommt ein Feld daneben (terminal/35).
    // Ohne gezeigte verlässt nichts ein Feld; eine behaltene bleibt (app-rahmen/43).
    openDialogNow(preset)
  }

  function openDialogNow(preset?: DialogPreset): void {
    if (dialogs.busy() || dialogs.question) return
    dialogs.close('search')
    if (isStarting()) return showNewSession(terminals.newSession!)
    if (!view.layout) terminals.leave()
    dialogs.show({ kind: 'new-session', preset })
  }

  /** Startet mit der Eingabe aus dem Dialog, für ein Ticket mit `ticket`. */
  function submitDialog(request: NewSessionRequest, ticket?: SessionLink): void {
    dialogs.close('new-session')
    void startNewSession(request, ticket)
  }

  function showProgress(progress: SessionProgress): void {
    if (progress.kind === 'stop') return
    const state = terminals.newSession
    if (state?.requestId !== progress.requestId || state.failure) return
    terminals.newSession = { ...state, build: progressed(state.build, progress, performance.now()) }
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    followCommands({
      // Den Schnellstart übernimmt der Schalter „Worktree“ der freien Session, wenn er gilt (worktree-management/05).
      'new-session': () => {
        if (!quickStartInWorktree?.()) void startNewSession()
      },
      'new-session-dialog': () => openDialog()
    }),
    api.sessions.onProgress(showProgress)
  ])

  /** Vergisst die gemerkte Wahl (Ordner, Modell, Aufwand, Berechtigung); die Antwort geht unverändert durch. */
  function resetChoices(): ReturnType<typeof api.newSession.resetChoices> {
    return api.newSession.resetChoices()
  }

  return {
    startingPanes,
    startInPane,
    startForSidebar,
    startAt,
    startNewSession,
    startPrepared,
    retryNewSession,
    confirmNewSession,
    startAnyway,
    runSetup,
    cancelNewSession,
    cancelStart,
    removeIncomplete,
    startInTerminal,
    showStarting,
    onTicketSessionStarted,
    onQuickStart,
    openDialog,
    submitDialog,
    resetChoices,
    follow
  }
})
