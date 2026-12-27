/**
 * Wo ein Eintrag im Import landet (Spec anforderungen-importieren,
 * Entscheidung 5): Ein Ticket kommt in das Feature über ihm; hängt es an einem
 * Ticket, in das Feature des obersten Ticket-Vorfahren. Ein Feature kommt in
 * das nächste Epic darüber, auch über Features und Tickets hinweg. Was nicht
 * importiert wird, ist für die Suche durchlässig. Ein Zyklus bricht die Suche
 * ab, ohne zu hängen.
 */
import type { ImportEntry } from './source'

/** Die Stufe eines Eintrags, der importiert wird; `undefined`: durchlässig. */
type LevelOf = (entry: ImportEntry) => 'epic' | 'feature' | 'ticket' | undefined
type ParentOf = (entry: ImportEntry) => ImportEntry | undefined

/** Die Vorfahren eines Eintrags, nächster zuerst; `cycle`, wenn die Kette in sich zurückläuft. */
function ancestors(entry: ImportEntry, parentOf: ParentOf): { chain: ImportEntry[]; cycle: boolean } {
  const seen = new Set([entry])
  const chain: ImportEntry[] = []
  for (let next = parentOf(entry); next; next = parentOf(next)) {
    if (seen.has(next)) return { chain, cycle: true }
    seen.add(next)
    chain.push(next)
  }
  return { chain, cycle: false }
}

/** Das nächste Epic über einem Feature, oder keines. */
export function epicAbove(entry: ImportEntry, parentOf: ParentOf, levelOf: LevelOf): ImportEntry | undefined {
  return ancestors(entry, parentOf).chain.find((one) => levelOf(one) === 'epic')
}

/**
 * Feature und oberster Ticket-Vorfahre eines Tickets. Die Suche endet am
 * ersten Feature oder Epic; in einem Zyklus gibt es weder Feature noch Vorfahren.
 */
export function ticketPlace(
  entry: ImportEntry,
  parentOf: ParentOf,
  levelOf: LevelOf
): { feature?: ImportEntry | undefined; topTicket?: ImportEntry | undefined } {
  const { chain, cycle } = ancestors(entry, parentOf)
  let topTicket: ImportEntry | undefined
  for (const one of chain) {
    const level = levelOf(one)
    if (level === 'feature') return { feature: one, topTicket }
    if (level === 'epic') return { topTicket }
    if (level === 'ticket') topTicket = one
  }
  return cycle ? {} : { topTicket }
}
