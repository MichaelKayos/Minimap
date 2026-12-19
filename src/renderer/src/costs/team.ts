/**
 * „Nur ich“ oder „Team“ auf den Kostenseiten (kosten/09). Im Team zeigen die Seiten die eigenen Sessions mit denen
 * aus den Momentaufnahmen anderer Rechner: Der Hauptprozess schickt die fremden Sessions, die dieser Rechner nicht
 * kennt, und Zuordnung und Namen über alle (`CostData.team`); so zählt jede Session einmal, die eigene gilt.
 */
import type { TEAM_SAVE_REASONS } from '../../../shared/contract/costs'
import type { CostData } from '../../../shared/costs/cost-data'
import { m } from '../composables/use-i18n'

export type CostPeople = 'me' | 'team'

export const COST_PEOPLE: readonly CostPeople[] = ['me', 'team']

/** Die Wahl im Kopf: „Nur ich“, „Team“. */
export function peopleChoice(people: CostPeople): string {
  return m().costs.people.choices[people]
}

/** Der Stoff, wie die Seiten ihn zeigen: im Team mit den fremden Sessions, sonst nur die eigenen. */
export function shownData(data: CostData | undefined, people: CostPeople): CostData | undefined {
  if (!data?.team || people === 'me') return data
  const { team, ...own } = data
  return { ...own, sessions: [...own.sessions, ...team.sessions], assignment: team.assignment, names: team.names }
}

/** Wie viele Rechner das Team zeigt, dieser mitgezählt; 0, wenn die Seiten nur diesen zeigen. */
export function teamMachines(data: CostData | undefined, people: CostPeople): number {
  return data?.team && people === 'team' ? data.team.machines.length + 1 : 0
}

export type CostTeamNotice =
  | { kind: 'saved'; file: string }
  | { kind: 'failed'; reason: (typeof TEAM_SAVE_REASONS)[number] | 'unknown' }

/** Das ruhige Wort nach „Für das Team speichern“. */
export function teamNoticeText(notice: CostTeamNotice): string {
  const words = m().costs.page.team
  if (notice.kind === 'saved') return words.saved(notice.file)
  return notice.reason === 'unknown' ? words.unknown : words.failed[notice.reason]
}
