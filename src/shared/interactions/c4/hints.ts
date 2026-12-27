/**
 * Hinweise zu einem gültigen C4-Modell (Ticket 49, specs/gestaltung-c4.md „Vom
 * Befund zum Auftrag“): Sie blockieren nichts und trennen sich von den Fehlern.
 * Ein Zyklus in den fachlichen Beziehungen ist ein Hinweis, kein Modellfehler. Ein Aufruf an sich selbst ist keiner
 * (Ticket 79).
 */
import type { C4Model } from './model'

/** Ein Zyklus: die Beziehungen in Laufrichtung, beginnend am ersten Element des Modells darin. */
export interface C4Hint {
  hint: 'relation_cycle'
  relations: string[]
}

/** Je Rückkante der Tiefensuche ein Zyklus; Elemente in Modellreihenfolge, Beziehungen in Listenreihenfolge. */
export function c4Hints(model: C4Model): C4Hint[] {
  const outgoing = new Map<string, { id: string; to: string }[]>()
  for (const relation of model.relations)
    outgoing.set(relation.from, [...(outgoing.get(relation.from) ?? []), { id: relation.id, to: relation.to }])
  const done = new Set<string>()
  const hints: C4Hint[] = []
  // Der Weg ab dem Startelement: je besuchtes Element die Beziehung, über die es erreicht wurde.
  const path: { element: string; via?: string }[] = []
  const visit = (element: string, via?: string): void => {
    path.push({ element, ...(via !== undefined && { via }) })
    for (const edge of outgoing.get(element) ?? []) {
      if (edge.to === element) continue
      const back = path.findIndex((step) => step.element === edge.to)
      if (back >= 0) {
        const relations = path.slice(back + 1).flatMap((step) => (step.via === undefined ? [] : [step.via]))
        hints.push({ hint: 'relation_cycle', relations: [...relations, edge.id] })
      } else if (!done.has(edge.to)) visit(edge.to, edge.id)
    }
    path.pop()
    done.add(element)
  }
  for (const element of model.elements) if (!done.has(element.id)) visit(element.id)
  return hints
}
