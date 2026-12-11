/**
 * „Abbrechen“ im Aufbau einer neuen Session (worktree-management/19, Q40): an
 * den laufenden Schritten „Worktree anlegen“, „Dateien kopieren“ und
 * „Vorbereiten“. Reine Funktionen über `Build` aus `start-steps.ts`.
 */
import type { Build, StartStep as Step, StepKey } from './start-steps'

/** Die Schritte, die sich abbrechen lassen. */
const CANCELLABLE: readonly StepKey[] = ['worktree', 'copying', 'setup']

/** Steht an diesem Schritt „Abbrechen“? Nur solange er läuft und noch kein Abbruch unterwegs ist. */
export function cancellable(
  step: Pick<Step, 'key' | 'state'>,
  current: Pick<Build, 'cancelling' | 'failure'>
): boolean {
  return (
    step.state === 'running' && CANCELLABLE.includes(step.key) && !current.cancelling && current.failure === undefined
  )
}

/** „Abbrechen“ ist geklickt: Bis der Hauptprozess antwortet, kein zweites. */
export function cancelling(current: Build): Build {
  return { ...current, cancelling: true }
}

/** Der Start ist abgebrochen: Der laufende Schritt heißt „abgebrochen“, der Aufbau geht nicht weiter. */
export function cancelled(current: Build, message: string, now: number): Build {
  const steps = current.steps.map((step): Step =>
    step.state === 'running' ? { ...step, state: 'cancelled', endedAt: now } : step
  )
  return { ...settled(current), steps, failure: message }
}

/** Ein Ergebnis ist da, welches auch immer: Der Klick auf „Abbrechen“ ist erledigt, ein neuer Versuch bietet es wieder an. */
export function settled(current: Build): Build {
  const { cancelling: _clicked, ...rest } = current
  return rest
}
