/**
 * Was der Dialog „Vorbereiten“ (worktree-management/20) als Wort zeigt: den
 * laufenden Schritt, die Rückfrage zu den Befehlen (Q34), das Abbrechen und
 * warum es scheiterte, mit denselben Wörtern wie der Aufbau einer Session.
 * Reine Funktionen; die Texte kommen in der Sprache der App.
 */
import type { PREPARE_AGAIN_REASONS, PrepareAgainAnswer } from '../../../shared/git/worktree-preparation'
import { m } from '../composables/use-i18n'

/** Ein Ende, nach dem der Dialog mit dem Grund stehen bleibt; `git`: Die Anfrage selbst scheiterte. */
type PrepareFailure =
  | { reason: (typeof PREPARE_AGAIN_REASONS)[number] | 'git' }
  | Extract<PrepareAgainAnswer, { reason: 'copy' | 'setup' }>

/** Wo „Vorbereiten“ steht: läuft (mit dem Schritt, sobald er kommt), wird abgebrochen, fragt oder scheiterte. */
export interface PrepareProgress {
  state: 'running' | 'cancelling' | 'asking' | 'failed'
  phase?: 'copying' | 'setup' | undefined
}

/** Der Zustand als Wort neben der Anzeige; scheiterte es, steht stattdessen der Grund da. */
export function prepareStatusText({ state, phase }: PrepareProgress): string {
  const steps = m().start.steps
  const words = m().sidebar.worktreeList.prepareDialog
  if (state === 'cancelling') return words.cancelling
  if (state === 'asking') return steps.setupAsking
  if (state === 'failed') return phase ? steps[phase].failed : steps.setup.failed
  return phase ? steps[phase].running : words.starting
}

/** Warum „Vorbereiten“ scheiterte, als Satz; bei Kopieren und Befehlen wie im Aufbau einer Session. */
export function prepareFailureText(failure: PrepareFailure): string {
  const text = m().failures.newSession
  if (failure.reason === 'denied') return m().failures.common.executionDenied
  if (failure.reason === 'copy') return failure.files ? text.copyFailed(failure.files.join(', ')) : text.ignoredUnknown
  if (failure.reason === 'setup')
    return failure.exitCode === undefined
      ? text.setupStopped(failure.command, text.setupReasons[failure.stopped ?? 'failed'])
      : text.setupExit(failure.command, failure.exitCode)
  if (failure.reason === 'cancelled') return m().start.steps.cancelled.setup
  return m().sidebar.worktreeList.prepareDialog.failed[failure.reason]
}
