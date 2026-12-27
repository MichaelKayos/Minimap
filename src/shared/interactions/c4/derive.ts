/**
 * Sichten aus vorhandenen Elementen ableiten (agent-driven-interactions/51, specs/gestaltung-c4.md: „automatische
 * Ableitung von Sichten“): je System Kontext und Container, je Container Komponenten, je Komponente Code. Eine Sicht
 * nimmt ihre Elemente der Ebene und die direkten Verbindungen zu erlaubten Nachbarn samt deren Enden auf. Die Anlage
 * ist eine gewöhnliche, ganz geprüfte Änderung; der Titel kommt aus dem Katalog der Oberfläche.
 */
import { applyC4Edit, type C4Edit, type C4EditRevision } from './edit'
import type { C4ElementKind, C4Model, C4View, C4ViewKind } from './model'

/** Eine ableitbare Sicht ohne ID und Titel. */
type C4DerivedView = Omit<C4View, 'id' | 'title'> & { scope: string }

/** Welche Ebenen ein Element als Geltungsbereich trägt und welche Nachbarn jede zeigt. */
const DERIVED: Partial<Record<C4ElementKind, readonly C4ViewKind[]>> = {
  system: ['context', 'container'],
  container: ['component'],
  component: ['code']
}
const NEIGHBOURS: Partial<Record<C4ViewKind, readonly C4ElementKind[]>> = {
  context: ['system', 'person'],
  container: ['system', 'person'],
  component: ['container', 'system', 'person'],
  code: []
}

function derived(model: C4Model, scope: string, kind: C4ViewKind): C4DerivedView | undefined {
  const kindOf = new Map(model.elements.map((element) => [element.id, element.kind]))
  const focus =
    kind === 'context'
      ? [scope]
      : model.elements.filter((element) => element.parent === scope && element.kind === kind).map(({ id }) => id)
  if (!focus.length) return undefined
  const neighbours = NEIGHBOURS[kind] ?? []
  const allowed = (id: string) => focus.includes(id) || (id !== scope && neighbours.includes(kindOf.get(id) ?? 'code'))
  const relevant = model.relations.filter(
    ({ from, to }) => (focus.includes(from) || focus.includes(to)) && allowed(from) && allowed(to)
  )
  const members = [...new Set([...focus, ...relevant.flatMap(({ from, to }) => [from, to])])]
  return { kind, scope, members, links: relevant.map(({ id }) => id) }
}

/** Alle ableitbaren Sichten in Modellreihenfolge. */
export function derivableViews(model: C4Model): C4DerivedView[] {
  return model.elements.flatMap((element) =>
    (DERIVED[element.kind] ?? []).flatMap((kind) => derived(model, element.id, kind) ?? [])
  )
}

/** Die erste freie ID `auto-<n>` unter den Sichten. */
function freeViewId(model: C4Model): string {
  const taken = new Set(model.views.map(({ id }) => id))
  let number = 1
  while (taken.has(`auto-${number}`)) number += 1
  return `auto-${number}`
}

/** Die Änderung, die die abgeleitete Sicht mit freier ID und `title` anlegt. */
export const derivedViewEdit = (model: C4Model, candidate: C4DerivedView, title: string): C4Edit => ({
  op: 'view',
  view: { id: freeViewId(model), title, ...candidate }
})

/** Legt die abgeleitete Sicht an, geprüft wie jede Änderung. */
export function withDerivedView(model: C4Model, candidate: C4DerivedView, title: string): C4EditRevision {
  return applyC4Edit(model, derivedViewEdit(model, candidate, title))
}
