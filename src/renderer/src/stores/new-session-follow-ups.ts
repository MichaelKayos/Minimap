/**
 * Was nach einem laufenden oder gescheiterten Start einer neuen Session geht:
 * „Erneut versuchen“, „Trotzdem starten“, „Ausführen“, „Abbrechen“ und beim
 * halb angelegten Worktree „Entfernen“ und „Erneut anlegen“ (worktree-management/06,
 * 17, 19). Aus `new-session.ts` gelöst, dort wären es zu viele Zeilen; der Store
 * gibt diese Funktionen unverändert weiter.
 */
import { startsAnyway } from '../../../shared/failure'
import type { NewSessionRequest } from '../../../shared/new-session'
import type { TerminalSize } from '../../../shared/terminal'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import type { SessionLink } from '../sessions/dialog-preset'
import { withSetup } from '../sessions/new-session-form'
import { cancelling } from '../sessions/start-cancel'
import * as steps from '../sessions/start-steps'
import type { useDialogsStore } from './dialogs'
import { onlyInFullscreen, refusedRemoval, removeWorktreeAt } from './new-session-outcome'
import type { NewSessionState, useTerminalsStore } from './terminals'

/** Was die Schritte vom Store brauchen. */
interface FollowUpParts {
  terminals: ReturnType<typeof useTerminalsStore>
  dialogs: ReturnType<typeof useDialogsStore>
  nextRequestId(): number
  show(state: NewSessionState): void
  launch(state: NewSessionState, terminal?: TerminalSize): Promise<void>
  confirm(
    request: NewSessionRequest | undefined,
    ticket: SessionLink | undefined,
    destination: Pick<NewSessionState, 'placement' | 'onStarted'>
  ): void
  startNow(
    request: NewSessionRequest | undefined,
    ticket: SessionLink | undefined,
    destination: Pick<NewSessionState, 'placement' | 'onStarted'>
  ): Promise<void>
}

export function createStartFollowUps({
  terminals,
  dialogs,
  nextRequestId,
  show,
  launch,
  confirm,
  startNow
}: FollowUpParts) {
  /** „Entfernen“ oder „Erneut anlegen“ beim halb angelegten Worktree läuft (worktree-management/17). */
  let removingIncomplete = false

  /** Bringt die startende oder gescheiterte neue Session ins Vollbild. */
  function showStarting(): void {
    if (terminals.newSession) show(terminals.newSession)
  }

  /**
   * „Erneut versuchen“: mit derselben Eingabe wie beim gescheiterten Start. Nach
   * einer gescheiterten Vorbereitung (etwa von der Kachel) erst ins Vollbild: Dort
   * entscheidet der Nutzer zwischen „Trotzdem starten“ und „Abbrechen“ (worktree-management/06).
   */
  function retryNewSession(): Promise<void> {
    const state = terminals.newSession
    const failed = state?.failure
    if (state?.failure && state.build.restartBlocked) {
      if (dialogs.busy()) return Promise.resolve()
      api.terminal.reconnect()
      return Promise.resolve(confirm(state.request, state.ticket, state))
    }
    if (failed && onlyInFullscreen(failed)) return Promise.resolve(showStarting())
    if (failed && state.again) return state.again()
    return startNow(state?.request, state?.ticket, {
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
      requestId: nextRequestId(),
      request: withSetup(failed.request, setup),
      ticket: failed.ticket,
      placement: failed.placement,
      ...(failed.onStarted && { onStarted: failed.onStarted }),
      build: next(failed.build, performance.now())
    }
    show(state)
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
    if (!removed?.ok && removed?.reason !== 'branch-kept')
      return void (terminals.newSession = refusedRemoval(failed, removed))
    if (recreate)
      return startNow(failed.request, failed.ticket, { placement: failed.placement, onStarted: failed.onStarted })
    terminals.newSession = undefined
    void terminals.back()
  }

  /** Der gescheiterte Start mit halbem Worktree, wenn gerade nichts anderes läuft. */
  function incompleteStart(): (NewSessionState & { incomplete: string }) | undefined {
    const failed = terminals.newSession
    if (failed?.incomplete === undefined || removingIncomplete || dialogs.busy()) return undefined
    return { ...failed, incomplete: failed.incomplete }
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

  return { showStarting, retryNewSession, startAnyway, runSetup, removeIncomplete, cancelStart, cancelNewSession }
}
