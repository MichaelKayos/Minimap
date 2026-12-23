/**
 * Wörter des Boards ohne Vue: Statuswort und Tooltip eines Tickets, Name und
 * Erklärung einer Phase, eine Änderung in Worten. Aus dem Katalog der Sprache.
 */
import type { SessionPhase } from '../../../shared/workflow/board'
import type { BoardTicketChange } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'

/** Das Statuswort eines Tickets („ungeklärt“), sonst der Tracker-Wert selbst. */
export function statusLabel(status: string): string {
  const text = m().workflow
  return text.statusWords[status] ?? text.unknownStatus(status)
}

/** Tooltip zum Statuswort: Bedeutung aus triage-labels.md und der Tracker-Wert. */
export function statusTitle(status: string): string {
  const text = m().workflow
  return text.statusTitle(text.statusMeanings[status] ?? '', status)
}

/** Name des Starts je Phase („Triagieren“) und der Satz, was die Session tut. */
export function phaseAction(phase: SessionPhase): string {
  return m().workflow.phase.action[phase]
}

export function phaseExplain(phase: SessionPhase): string {
  return m().workflow.phase.explain[phase]
}

/** Die Änderung in Worten, für Hinweise zu nicht Gespeichertem. */
export function describeChange(change: BoardTicketChange, columnTitle: (id: string) => string): string {
  const text = m().workflow.change
  switch (change.kind) {
    case 'stage':
      return text.stage(columnTitle(change.stage))
    case 'criterion':
      return text.criterion(change.label, change.checked)
    case 'criterionPlan':
      return text.criterionPlan(change.label)
    case 'addCriterion':
      return text.addCriterion(change.label)
    case 'removeCriterion':
      return text.removeCriterion(change.label)
    case 'resolve':
      return text.resolve
    case 'reopen':
      return text.reopen
    case 'archive':
      return text.archive
    case 'restore':
      return text.restore
    case 'addReference':
      return text.addReference(change.path)
    case 'removeReference':
      return text.removeReference(change.path)
    case 'linkSession':
      return text.linkSession
    case 'unlinkSession':
      return text.unlinkSession
    case 'status':
      return text.status(statusLabel(change.status))
  }
}
