import { defineStore } from 'pinia'
import type { NewSessionRequest } from '../../../shared/new-session'
import type { SessionProgress } from '../../../shared/session-progress'
import type { TerminalSize } from '../../../shared/terminal'
import { api } from '../app/api'
import { confirmsInTerminal, unexpected } from '../../../shared/failure'
import { errorText } from '../readable-error'
import * as steps from '../start-steps'
import { useDialogsStore, type DialogPreset, type TicketLink } from './dialogs'
import { allHalves, useLeaveGuardsStore } from './leave-guards'
import { useStartupStore } from './startup'
import { useTerminalsStore, type NewSessionState } from './terminals'
import { useViewStore } from './view'

/** Ergebnis von `startInBackground`. */
type BackgroundStart =
  | { kind: 'started'; sessionId: string }
  | { kind: 'failed'; message: string }
  /** Claude Code will eine Bestätigung: Der Start ist im Vollbild, dort fragt es. */
  | { kind: 'confirm' }
  /** Ein Dialog ist offen oder ein anderer Start läuft im Vollbild: Nichts gestartet. */
  | { kind: 'busy' }

/**
 * Der Start einer neuen Session: aus dem Dialog, als Schnellstart oder aus dem
 * Board im Hintergrund. Den Stand der neuen Session und ihren Aufbau hält der
 * Terminals-Store; der Start ist aus ihm gezogen (technik/136).
 */
export const useNewSessionStore = defineStore('newSession', () => {
  const terminals = useTerminalsStore()
  const view = useViewStore()
  const dialogs = useDialogsStore()
  const guards = useLeaveGuardsStore()
  /** Ohne Claude Code öffnen Start und Fortsetzen das Fenster zur Fehlerbehebung (app-rahmen/32). */
  const startup = useStartupStore()
  let requestId = 0
  /** Verknüpft eine gestartete Session mit ihrem Ticket (Workflow-Board). */
  let linkTicket: ((link: TicketLink, sessionId: string) => void) | undefined
  function onTicketSessionStarted(link: (link: TicketLink, sessionId: string) => void): void {
    linkTicket = link
  }

  function showNewSession(state: NewSessionState): void {
    terminals.leave()
    terminals.newSession = state
    view.dispatch({ type: 'starting' })
  }

  function isStarting(): boolean {
    return !!terminals.newSession && terminals.newSession.failure === undefined
  }

  /**
   * Startet eine neue Session und zeigt sie im Vollbild, mit `request` aus dem
   * Dialog, ohne als Schnellstart. Läuft schon ein Start, kommt nur er wieder
   * nach vorn.
   */
  function startNewSession(request?: NewSessionRequest, ticket?: TicketLink): Promise<void> {
    if (!startup.requireClaude()) return Promise.resolve()
    return new Promise((resolve) => {
      guards.leaving(allHalves, () => resolve(startNewSessionNow(request, ticket)))
    })
  }

  async function startNewSessionNow(request?: NewSessionRequest, ticket?: TicketLink): Promise<void> {
    // Der offene Dialog startet nur über sich selbst. Während „Umbenennen“
    // offen ist, wechselt nichts darunter.
    if (dialogs.busy()) return
    dialogs.closeSearch()
    if (isStarting()) return showNewSession(terminals.newSession!)
    const state: NewSessionState = {
      requestId: ++requestId, request, ticket, build: steps.startBuild(performance.now(), request)
    }
    showNewSession(state)
    await launch(state)
  }

  /** Startet und zeigt danach die Session oder den Fehler. */
  async function launch(state: NewSessionState, terminal?: TerminalSize): Promise<void> {
    const result = await api.newSession
      .start({ request: state.request, requestId: state.requestId, terminal })
      .catch((error: unknown) => ({ ok: false as const, failure: unexpected(errorText(error)) }))
    const current = terminals.newSession?.requestId === state.requestId ? terminals.newSession : state
    // Verlangt Claude Code eine Bestätigung, geht es gleich ins Terminal: Dort
    // fragt es selbst. Scheitert schon der Start im Terminal, bleibt der Fehler.
    // Wie ein Fehler kommt die Frage nach vorn, auch wenn man woanders ist. Der
    // Schritt „Session gestartet“ läuft dabei weiter.
    if (!result.ok && confirmsInTerminal(result.failure) && !terminal && terminals.newSession?.requestId === state.requestId) {
      return showNewSession({ ...current, requestId: ++requestId, inTerminal: true })
    }
    // Auch wenn man inzwischen woanders ist: Sonst ginge der Fehler verloren.
    if (!result.ok) {
      const build = steps.fail(current.build, result.failure.message, performance.now())
      return showNewSession({ ...current, inTerminal: false, failure: result.failure, build })
    }
    const wanted = view.newSessionShown
    // Die Schritte bleiben stehen: Das Terminal setzt sie fort, auch eines, das
    // die Session schon im Hintergrund angehängt hat.
    terminals.builds.set(result.sessionId, steps.continueWith(current.build, terminals.builds.get(result.sessionId), performance.now()))
    terminals.newSession = undefined
    // Vielleicht hat sie schon ein Terminal, weil sie im Hintergrund läuft.
    terminals.add(result.sessionId)
    if (wanted) terminals.activate(result.sessionId)
    // Erst jetzt: Abbruch oder Fehler lassen das Ticket, wie es ist.
    if (current.ticket) linkTicket?.(current.ticket, result.sessionId)
  }

  /**
   * Startet eine Session, ohne die Ansicht zu wechseln (workflow-board/39): Das
   * Board bleibt, die Session kommt ins Raster und nach dem Start ans Ticket.
   * Verlangt Claude Code eine Bestätigung, kommt der Start doch ins Vollbild,
   * weil es dort selbst fragt (`confirm`). Läuft gerade ein Start im Vollbild
   * oder ist ein Dialog offen, bleibt es bei dem: `busy`.
   */
  async function startInBackground(request: NewSessionRequest, ticket?: TicketLink): Promise<BackgroundStart> {
    const state: NewSessionState = {
      requestId: ++requestId, request, ticket, build: steps.startBuild(performance.now(), request)
    }
    const result = await api.newSession
      .start({ request, requestId: state.requestId })
      .catch((error: unknown) => ({ ok: false as const, failure: unexpected(errorText(error)) }))
    if (!result.ok) {
      if (!confirmsInTerminal(result.failure)) return { kind: 'failed', message: result.failure.message }
      if (dialogs.busy() || isStarting()) return { kind: 'busy' }
      const now = performance.now()
      const build = steps.reach(steps.startBuild(now, request), 'started', now)
      showNewSession({ requestId: ++requestId, request, ticket, inTerminal: true, build })
      return { kind: 'confirm' }
    }
    terminals.builds.set(result.sessionId, steps.continueWith(state.build, terminals.builds.get(result.sessionId), performance.now()))
    terminals.add(result.sessionId)
    if (ticket) linkTicket?.(ticket, result.sessionId)
    return { kind: 'started', sessionId: result.sessionId }
  }

  /**
   * „In Minimap bestätigen“: derselbe Start noch einmal, diesmal in einem
   * Terminal im Vollbild. Claude Code fragt dort selbst, der Nutzer antwortet.
   * Los geht es, sobald das Terminal seine Größe kennt (`startInTerminal`).
   */
  function confirmNewSession(): void {
    const failed = terminals.newSession
    if (!failed?.failure || !confirmsInTerminal(failed.failure) || dialogs.busy()) return
    const now = performance.now()
    const build = steps.reach(steps.startBuild(now, failed.request), 'started', now)
    showNewSession({ requestId: ++requestId, request: failed.request, ticket: failed.ticket, inTerminal: true, build })
  }

  function startInTerminal(size: TerminalSize): void {
    const state = terminals.newSession
    if (state?.inTerminal && !state.failure) void launch(state, size)
  }

  /** Bringt die startende oder gescheiterte neue Session ins Vollbild. */
  function showStarting(): void {
    if (terminals.newSession) showNewSession(terminals.newSession)
  }

  /** „Erneut versuchen“: mit derselben Eingabe wie beim gescheiterten Start. */
  function retryNewSession(): Promise<void> {
    return startNewSessionNow(terminals.newSession?.request, terminals.newSession?.ticket)
  }

  /**
   * Öffnet den Dialog über dem Raster. Während eines Starts zeigt die App nur
   * diesen: Eine Eingabe ließe sich dann nicht abschicken.
   */
  function openDialog(preset?: DialogPreset): void {
    if (dialogs.busy() || dialogs.stopQuestion || !startup.requireClaude()) return
    guards.leaving(allHalves, () => openDialogNow(preset))
  }

  function openDialogNow(preset?: DialogPreset): void {
    if (dialogs.busy() || dialogs.stopQuestion) return
    dialogs.closeSearch()
    if (isStarting()) return showNewSession(terminals.newSession!)
    terminals.leave()
    dialogs.showDialog(preset)
  }

  /** Startet mit der Eingabe aus dem Dialog, für ein Ticket mit `ticket`. */
  function submitDialog(request: NewSessionRequest, ticket?: TicketLink): void {
    dialogs.closeDialog()
    void startNewSession(request, ticket)
  }

  function showProgress(progress: SessionProgress): void {
    if (progress.kind !== 'start') return
    const state = terminals.newSession
    if (state?.requestId === progress.requestId && !state.failure) {
      const build = steps.reach(state.build, steps.stepOfPhase[progress.phase], performance.now())
      terminals.newSession = { ...state, build }
    }
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  let following = false
  function follow(): void {
    if (following) return
    following = true
    api.newSession.onRequested(() => void startNewSession())
    api.newSession.onDialogRequested(() => openDialog())
    api.sessions.onProgress(showProgress)
  }

  return {
    startNewSession,
    startInBackground,
    retryNewSession,
    confirmNewSession,
    startInTerminal,
    showStarting,
    onTicketSessionStarted,
    openDialog,
    submitDialog,
    follow
  }
})
