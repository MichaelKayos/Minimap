/**
 * Regeln des Schalters „Autopilot“ an Feature und Epic ohne Vue (workflow-board/62,
 * Q116): welchen Wert er zeigt, solange geschrieben wird und bis der Dateiwächter
 * den neuen Stand bringt; welcher Grund aus den Ergebnissen des Schreibens folgt
 * und wie der Hinweis ihn nennt; was der Schalter am Epic zeigt. Den Zustand hält
 * `stores/workflow-autopilot.ts`.
 */
import type { FileProblem } from '../../../shared/file-problem'
import type { Feature, FeatureEditResult } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { fileProblemMessage } from '../errors/readable-error'

/** Der gewollte Wert eines Features, bis das Board ihn zeigt. */
export interface PendingAutopilot {
  on: boolean
}

/** Was ein Schreiben einem Feature brachte; `unreachable`: Die Anfrage selbst scheiterte. */
export type AutopilotOutcome = FeatureEditResult | { kind: 'unreachable' }

/** Warum der Schalter nicht schaltete, als Daten; der Hinweis nennt ihn mit `autopilotRefusalText`. */
export type AutopilotRefusal =
  | { reason: 'gone' | 'outside' | 'unreachable' }
  | { reason: 'file'; problem: FileProblem }
  /** Mehrere scheiterten, oder eines, dessen `spec.md` sich inzwischen geändert hatte. */
  | { reason: 'notSaved'; features: string[] }

/** Der Wert, den der Schalter zeigt: der gewollte, sonst der gespeicherte. */
export const shownAutopilot = (pending: PendingAutopilot | undefined, stored: boolean): boolean => pending?.on ?? stored

/**
 * Gilt der gewollte Wert noch? Ja, solange für das Feature geschrieben wird
 * (`writing`, auch ein wartendes Schreiben), danach bis das Board ihn zeigt.
 * Ein Stand ohne das Feature beendet ihn. Einen Stand, den jemand anderes
 * danach schrieb, erkennt das nicht: Er gilt erst nach dem nächsten Klick.
 */
export function keepsPending(
  pending: PendingAutopilot,
  feature: Pick<Feature, 'autopilot'> | undefined,
  writing: boolean
): boolean {
  if (writing) return true
  return !!feature && feature.autopilot !== pending.on
}

/**
 * Nach einem Schreiben: Wartet ein weiteres, entscheidet das. Scheiterte es,
 * gilt wieder der gespeicherte Wert; sonst wie `keepsPending`.
 */
export function keepsAfterWrite(
  pending: PendingAutopilot,
  outcome: AutopilotOutcome,
  feature: Pick<Feature, 'autopilot'> | undefined,
  writing: boolean
): boolean {
  if (writing) return true
  return outcome.kind === 'saved' && keepsPending(pending, feature, false)
}

/** Der Grund aus den Ergebnissen je Feature, `undefined`, wenn alle geschrieben sind. */
export function autopilotRefusal(
  outcomes: readonly { feature: string; outcome: AutopilotOutcome }[]
): AutopilotRefusal | undefined {
  const failed = outcomes.filter(({ outcome }) => outcome.kind !== 'saved')
  const first = failed[0]?.outcome
  if (!first) return undefined
  if (failed.some(({ outcome }) => outcome.kind === 'unreachable')) return { reason: 'unreachable' }
  // Scheitert eines, steht der Grund als Wort da; scheitern mehrere, ihre Namen.
  if (failed.length === 1 && first.kind === 'failed')
    return { reason: 'file', problem: { reason: first.reason, entry: first.entry } }
  if (failed.length === 1 && first.kind === 'refused') return { reason: first.reason }
  return { reason: 'notSaved', features: failed.map(({ feature }) => feature) }
}

/** Der Text des Hinweises; `titleOf` nennt ein Feature mit seinem Namen. */
export function autopilotRefusalText(refusal: AutopilotRefusal, titleOf: (id: string) => string): string {
  const text = m().workflow
  switch (refusal.reason) {
    case 'gone':
    case 'outside':
      return text.editFeature[refusal.reason]
    case 'file':
      return text.ticket.writeFailed(fileProblemMessage(refusal.problem))
    case 'unreachable':
      return text.ticket.writeFailed(m().failures.common.unexpected)
    case 'notSaved':
      return text.epic.notSaved(refusal.features.map(titleOf))
  }
}

/** Was der Schalter am Epic zeigt. */
export interface EpicSwitchState {
  on: boolean
  /** „n/m“, wenn einige an sind. */
  detail: string | undefined
  disabled: boolean
}

/**
 * Der Schalter am Epic aus der Zahl seiner Features (`epicAutopilot`): an, wenn
 * alle an sind; bei einigen „n/m“ daneben; gesperrt ohne Features.
 */
export function epicSwitchState({ on, of }: { on: number; of: number }): EpicSwitchState {
  const partly = on > 0 && on < of
  return {
    on: of > 0 && on === of,
    detail: partly ? m().workflow.features.epics.autopilotShare(on, of) : undefined,
    disabled: of === 0
  }
}
