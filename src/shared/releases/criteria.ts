/**
 * Die Freigabekriterien eines Releases (D23, Festlegung 10): der Stand je Kriterium, die Summe, die Schritte „abhaken“,
 * „hinzufügen“ und „entfernen“ und was von ihnen nach einem neuen Stand der Datei bleibt (D8). Rein.
 */
import { isDone } from '../workflow/board'
import type { Ticket } from '../workflow/model'
import type { ReleaseCriterion } from './model'
import { ticketEntry } from './scope'

/**
 * Der Stand eines Kriteriums. `ticket`: noch nicht erfüllt, sein Wort kommt vom Ticket wie im Umfang; `missing`: Das
 * Ticket gibt es nicht; `open`: ohne Ticket und nicht abgehakt.
 */
export type CriterionStand =
  | { readonly state: 'met' | 'missing' | 'open' }
  | { readonly state: 'ticket'; readonly ticket: Ticket }

/** Der Stand je Kriterium, in der Reihenfolge der Liste. Tragen zwei Dateien dieselbe Nummer, gilt die erste. */
export const criterionStands = (criteria: readonly ReleaseCriterion[], tickets: readonly Ticket[]): CriterionStand[] =>
  criteria.map((criterion) => {
    if ('done' in criterion) return { state: criterion.done ? 'met' : 'open' }
    const ticket = tickets.find((one) => ticketEntry(one).id === criterion.ticket)
    if (!ticket) return { state: 'missing' }
    return isDone(ticket) ? { state: 'met' } : { state: 'ticket', ticket }
  })

/** So viele Kriterien sind erfüllt; „nicht gefunden“ zählt nicht dazu. */
export const metCount = (stands: readonly CriterionStand[]): number =>
  stands.filter(({ state }) => state === 'met').length

/** Die Liste, in der das Kriterium an der Stelle `at` abgehakt oder wieder offen ist; eines mit Ticket bleibt. */
export const withDone = (criteria: readonly ReleaseCriterion[], at: number, done: boolean): ReleaseCriterion[] =>
  criteria.map((one, index) => (index === at && 'done' in one ? { ...one, done } : one))

/** Die Liste ohne das Kriterium an der Stelle `at`. */
export const withoutCriterion = (criteria: readonly ReleaseCriterion[], at: number): ReleaseCriterion[] =>
  criteria.filter((_, index) => index !== at)

/** Die Liste mit `added` am Ende; steht es mit Titel und Ticket schon da, bleibt sie gleich. */
export const withCriterion = (
  criteria: readonly ReleaseCriterion[],
  added: ReleaseCriterion
): readonly ReleaseCriterion[] =>
  criteria.some((one) => criterionKey(one) === criterionKey(added)) ? criteria : [...criteria, added]

/** Zwei Kriterien sind dasselbe, wenn Titel und Ticket gleich sind; `done` ist nur ihr Stand. */
const criterionKey = (one: ReleaseCriterion): string => JSON.stringify([one.title, 'ticket' in one ? one.ticket : null])

/** Je Schlüssel das Kriterium; von Hand kann dasselbe zweimal dastehen, dann zählt die Stelle mit. */
function keyed(criteria: readonly ReleaseCriterion[]): Map<string, ReleaseCriterion> {
  const found = new Map<string, ReleaseCriterion>()
  for (const one of criteria) {
    let again = 0
    while (found.has(`${criterionKey(one)}${again}`)) again++
    found.set(`${criterionKey(one)}${again}`, one)
  }
  return found
}

const doneOf = (one: ReleaseCriterion | undefined): boolean | undefined => (one && 'done' in one ? one.done : undefined)

/** Ob beide Listen dasselbe sagen, auch in der Reihenfolge. */
export const sameCriteria = (a: readonly ReleaseCriterion[], b: readonly ReleaseCriterion[]): boolean =>
  a.length === b.length &&
  a.every((one, at) => {
    const other = b[at]
    return !!other && criterionKey(one) === criterionKey(other) && doneOf(one) === doneOf(other)
  })

/** Die geänderte Liste `to` mit dem gelesenen Stand `from`, auf dem sie beruht. */
export interface CriteriaEdit {
  readonly from: readonly ReleaseCriterion[]
  readonly to: readonly ReleaseCriterion[]
}

/** Dieselben Schritte auf dem neuen Stand `now`: Was dort inzwischen dazukam, wegfiel oder abgehakt ist, bleibt so. */
export function rebasedCriteria({ from, to }: CriteriaEdit, now: readonly ReleaseCriterion[]): ReleaseCriterion[] {
  const [before, after, current] = [keyed(from), keyed(to), keyed(now)]
  const kept = [...current].flatMap(([key, one]) => {
    const known = before.get(key)
    const next = after.get(key)
    if (known && !next) return []
    return [known && next && doneOf(known) !== doneOf(next) ? next : one]
  })
  const added = [...after].filter(([key]) => !before.has(key) && !current.has(key)).map(([, one]) => one)
  return [...kept, ...added]
}
