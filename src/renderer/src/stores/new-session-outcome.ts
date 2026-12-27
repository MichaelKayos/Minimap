/**
 * Der Stand der neuen Session nach einem Ergebnis des Hauptprozesses: Scheitern,
 * Abbruch, Fortschritt, verweigertes Entfernen des halben Worktrees. Aus
 * `new-session.ts` gelöst (dort wären es zu viele Zeilen); bis auf
 * `removeWorktreeAt` reine Funktionen.
 */
import { startsAnyway, type Failure } from '../../../shared/failure'
import type { DiscardIncompleteReason } from '../../../shared/git/incomplete-worktree'
import type { SetupOrigin } from '../../../shared/git/worktree-setup'
import type { SessionProgress } from '../../../shared/session-progress'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import * as steps from '../sessions/start-steps'
import { cancelled, settled } from '../sessions/start-cancel'
import type { NewSessionState } from '../sessions/new-session-state'

/**
 * Was „Erneut versuchen“ nur im Vollbild zeigt, statt es zu versuchen: „Trotzdem
 * starten“ nach der Vorbereitung, und beim halb angelegten Worktree „Entfernen“
 * und „Erneut anlegen“ (worktree-management/17).
 */
export const onlyInFullscreen = (failure: Failure): boolean =>
  startsAnyway(failure) || failure.kind === 'worktree-incomplete'

/**
 * Der Stand nach einem gescheiterten Start: der Fehler im Schritt, oder die
 * Frage nach den Befehlen der Vorbereitung (Q34), die erst nach Zustimmung
 * laufen, oder der halb angelegte Worktree (worktree-management/17); dazu
 * Git's erste Zeile, wenn Anlegen scheiterte.
 */
export function failedStart(
  current: NewSessionState,
  result: {
    failure: Failure
    setup?: string[] | undefined
    setupOrigins?: SetupOrigin[] | undefined
    incomplete?: string | undefined
    gitMessage?: string | undefined
  },
  now: number,
  restartBlocked = false
): NewSessionState {
  const asks = result.failure.kind === 'setup-approval' ? result.setup : undefined
  const incomplete = result.failure.kind === 'worktree-incomplete' ? result.incomplete : undefined
  const from = settled(current.build)
  const failed = incomplete ? steps.incomplete(from, result.failure.message, now) : stopped(from, result.failure, now)
  const build = asks
    ? withOrigins(steps.ask(from, asks, now), result.setupOrigins)
    : steps.withGitMessage(failed, result.gitMessage)
  if (restartBlocked) build.restartBlocked = true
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

export function progressUpdate(
  state: NewSessionState | undefined,
  progress: SessionProgress,
  now: number
): NewSessionState | undefined {
  if (progress.kind === 'stop') return
  if (state?.requestId !== progress.requestId) return
  // Meldung und Antwort kommen auf getrennten Wegen: Was zum Kopieren und die
  // letzte Ausgabe dürfen nach einem Fehler oder der Rückfrage noch kommen
  // (worktree-management/25). Jeder neue Versuch hat eine eigene `requestId`;
  // Schritte ändern am gescheiterten Aufbau nichts (`reach`).
  if (state.failure && progress.kind === 'start') return
  return { ...state, build: progressed(state.build, progress, now) }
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

/** Git entfernte den halben Worktree nicht: der Grund, dazu Git's Zeile vom Entfernen statt der vom Anlegen. */
export function refusedRemoval(
  failed: NewSessionState,
  removed: { reason: DiscardIncompleteReason; gitMessage?: string } | undefined
): NewSessionState {
  const reason = m().start.steps.discardFailed[removed?.reason ?? 'git']
  const { gitMessage: _added, ...build } = failed.build
  return { ...failed, build: steps.withGitMessage({ ...build, failure: reason }, removed?.gitMessage) }
}

/** Die Anfrage „halben Worktree verwerfen“; wirft sie, nichts. */
export async function removeWorktreeAt(path: string) {
  try {
    return await api.git.discardIncomplete({ path })
  } catch (error) {
    reportError('Halb angelegten Worktree entfernen', error)
    return undefined
  }
}
