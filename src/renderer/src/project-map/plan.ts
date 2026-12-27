import type { MapTexts } from '../../../shared/i18n/de/project-map'
import type { GateRow, RequirementRow } from '../../../shared/project-map'
import { isDecided, isSkipped } from '../../../shared/workflow/plan-trace'

type PlanTexts = MapTexts['plan']

/** Rang und Lücken einer Anforderung als Wörter; eine gestrichene hat keine Lücken mehr. */
export function requirementWords(row: RequirementRow, t: PlanTexts): string[] {
  if (row.dropped) return [t.dropped]
  const rank = row.priority ? t.priority[row.priority] : t.noPriority
  return [rank, ...(row.sourced ? [] : [t.noSource]), ...(row.tickets.length ? [] : [t.noTicket])]
}

export function criteriaWord({ criteria, proven }: RequirementRow['tickets'][number], t: PlanTexts): string {
  return criteria ? t.proven(proven, criteria) : t.noCriteria
}

/** Das Urteil als Wort, dazu, was ihm fehlt; ein offenes Gate braucht noch keinen Beleg. Unbekannte Wörter stehen da wie im Plan. */
export function gateWord(gate: GateRow | undefined, t: PlanTexts): string {
  if (!gate?.verdict) return t.noVerdict
  const word = (Object.hasOwn(t.verdict, gate.verdict) ? t.verdict[gate.verdict] : undefined) ?? gate.verdict
  if (gate.evidenced || !isDecided(gate)) return word
  return word + ' · ' + (isSkipped(gate) ? t.noReason : t.noEvidence)
}
