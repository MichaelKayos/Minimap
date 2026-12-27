/**
 * Eine Sicht eines geprüften C4-Modells aufgelöst (Ticket 49): Elemente mit ihrer
 * Grenze, Instanzen mit dem System oder Container, den sie ausführen, und die
 * Verbindungen in Reihenfolge. Im Ablauf trägt jede Verbindung ihren Schritt;
 * eine wiederholte Beziehung erscheint als eigener Schritt. Dazu die Sichten
 * eine Ebene darüber und darunter (Kontext, Container, Komponenten, Code).
 * Auswahl und Zoom gehören nicht hierher, nur die Daten.
 */
import type { C4Element, C4Model, C4Relation, C4View, C4ViewKind } from './model'

export interface C4ResolvedElement {
  element: C4Element
  /** Die Grenze, in der das Element liegt, wenn es eine hat. */
  boundary?: C4Element
  /** Nur Instanzen: das ausgeführte System oder der Container. */
  instanceOf?: C4Element
}

interface C4ResolvedLink {
  relation: C4Relation
  /** Nur im Ablauf: der Schritt ab 1. */
  step?: number
}

export interface C4ResolvedView {
  view: C4View
  scope?: C4Element
  elements: C4ResolvedElement[]
  links: C4ResolvedLink[]
  /** Die Sichten eine Ebene darüber, deren Mitglied der Geltungsbereich ist. */
  parentViews: string[]
  /** Die Sichten eine Ebene darunter, deren Geltungsbereich hier Mitglied ist. */
  childViews: string[]
}

/** Die vier Ebenen in ihrer Reihenfolge. */
const LEVELS: readonly C4ViewKind[] = ['context', 'container', 'component', 'code']

/** Führt `lower` eine Ebene tiefer als `upper` in eines seiner Mitglieder? */
function zoomsInto(upper: C4View, lower: C4View): boolean {
  const level = LEVELS.indexOf(upper.kind)
  return (
    level >= 0 && LEVELS[level + 1] === lower.kind && lower.scope !== undefined && upper.members.includes(lower.scope)
  )
}

/** Die Sicht `viewId` aufgelöst; `undefined`, wenn das Modell sie nicht hat. */
export function resolveC4View(model: C4Model, viewId: string): C4ResolvedView | undefined {
  const view = model.views.find((candidate) => candidate.id === viewId)
  if (!view) return undefined
  const elements = new Map(model.elements.map((element) => [element.id, element]))
  const relations = new Map(model.relations.map((relation) => [relation.id, relation]))
  const lookup = (id: string | undefined) => (id === undefined ? undefined : elements.get(id))
  const resolved = view.members.flatMap((id) => {
    const element = elements.get(id)
    if (!element) return []
    const boundary = lookup(element.parent)
    const instanceOf = lookup(element.ref)
    return [{ element, ...(boundary && { boundary }), ...(instanceOf && { instanceOf }) }]
  })
  const links = view.links.flatMap((id, index) => {
    const relation = relations.get(id)
    if (!relation) return []
    return [{ relation, ...(view.kind === 'dynamic' && { step: index + 1 }) }]
  })
  const scope = lookup(view.scope)
  return {
    view,
    ...(scope && { scope }),
    elements: resolved,
    links,
    parentViews: model.views.filter((other) => zoomsInto(other, view)).map((other) => other.id),
    childViews: model.views.filter((other) => zoomsInto(view, other)).map((other) => other.id)
  }
}
