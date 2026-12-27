/**
 * Fachregeln für die sieben Sichten eines C4-Modells (Ticket 49): Geltungsbereich,
 * Umgebung, Mitglieder je Sichttyp, Grenzen und Verbindungen. Statische Sichten
 * nennen eine Beziehung höchstens einmal; der Ablauf darf sie wiederholen, seine
 * Reihenfolge ist die Schrittfolge. Läuft nach den Elementregeln: Grenzen sind
 * bekannt und ohne Kreis.
 */
import {
  problem,
  type C4Element,
  type C4ElementKind,
  type C4Model,
  type C4Problem,
  type C4Relation,
  type C4View,
  type C4ViewKind
} from './model'

/** Die Art des Geltungsbereichs je Sichttyp; die Landschaft hat keinen. */
const SCOPE: Record<C4ViewKind, readonly C4ElementKind[]> = {
  context: ['system'],
  container: ['system'],
  component: ['container'],
  code: ['component'],
  landscape: [],
  dynamic: ['container', 'system'],
  deployment: ['node']
}

/** Die Elementarten je Sichttyp. */
const MEMBERS: Record<C4ViewKind, readonly C4ElementKind[]> = {
  context: ['person', 'system'],
  landscape: ['person', 'system'],
  container: ['person', 'system', 'container'],
  component: ['person', 'system', 'container', 'component'],
  code: ['code'],
  dynamic: ['person', 'system', 'container', 'component'],
  deployment: ['instance', 'infra']
}

interface ModelIndex {
  elements: ReadonlyMap<string, C4Element>
  relations: ReadonlyMap<string, C4Relation>
}

function scopeProblem(view: C4View, at: string, index: ModelIndex): C4Problem | undefined {
  const allowed = SCOPE[view.kind]
  if (view.scope === undefined) return allowed.length ? problem(`${at}/scope`, 'wrong_scope') : undefined
  const scope = index.elements.get(view.scope)
  if (!scope || !allowed.includes(scope.kind)) return problem(`${at}/scope`, 'wrong_scope')
  if (view.kind === 'deployment' && view.environment === undefined)
    return problem(`${at}/environment`, 'missing_environment')
  return undefined
}

/** Liegt das Element über seine Grenzen im Knoten `scope`? */
function within(element: C4Element, scope: string | undefined, index: ModelIndex): boolean {
  for (let parent = element.parent; parent !== undefined; parent = index.elements.get(parent)?.parent)
    if (parent === scope) return true
  return false
}

function placementProblem(view: C4View, element: C4Element, at: string, index: ModelIndex): C4Problem | undefined {
  if (!MEMBERS[view.kind].includes(element.kind)) return problem(at, 'member_kind')
  if (view.kind === 'deployment')
    return within(element, view.scope, index) ? undefined : problem(at, 'outside_environment')
  // Die Elemente der eigenen Ebene liegen in der Grenze der Sicht, im Ablauf auch die Komponenten.
  const bounded = element.kind === view.kind || (view.kind === 'dynamic' && element.kind === 'component')
  return bounded && element.parent !== view.scope ? problem(at, 'outside_boundary') : undefined
}

function memberProblem(view: C4View, at: string, index: ModelIndex): C4Problem | undefined {
  const seen = new Set<string>()
  for (const [position, id] of view.members.entries()) {
    const here = `${at}/members/${position}`
    if (seen.has(id)) return problem(here, 'duplicate_member')
    seen.add(id)
    const element = index.elements.get(id)
    if (!element) return problem(here, 'unknown_member')
    const found = placementProblem(view, element, here, index)
    if (found) return found
  }
  return undefined
}

/** Das zentrale Element: der Kontext zeigt sein System, die Ebenen 2 bis 4 mindestens ein Element ihrer Art. */
function focusProblem(view: C4View, at: string, index: ModelIndex): C4Problem | undefined {
  if (view.kind === 'context')
    return view.scope !== undefined && view.members.includes(view.scope)
      ? undefined
      : problem(`${at}/members`, 'missing_focus')
  if (view.kind !== 'container' && view.kind !== 'component' && view.kind !== 'code') return undefined
  const shown = view.members.some((id) => index.elements.get(id)?.kind === view.kind)
  return shown ? undefined : problem(`${at}/members`, 'missing_focus')
}

function linkProblem(view: C4View, at: string, index: ModelIndex): C4Problem | undefined {
  if (view.kind === 'dynamic' && !view.links.length) return problem(`${at}/links`, 'empty_flow')
  const seen = new Set<string>()
  for (const [position, id] of view.links.entries()) {
    const here = `${at}/links/${position}`
    const relation = index.relations.get(id)
    if (!relation) return problem(here, 'unknown_relation')
    if (view.kind !== 'dynamic' && seen.has(id)) return problem(here, 'repeated_link')
    seen.add(id)
    if (!view.members.includes(relation.from) || !view.members.includes(relation.to))
      return problem(here, 'hidden_link_end')
  }
  return undefined
}

/** Das erste Problem der Sichten in ihrer Reihenfolge. */
export function viewProblem(model: C4Model, index: ModelIndex): C4Problem | undefined {
  for (const [position, view] of model.views.entries()) {
    const at = `/views/${position}`
    const found =
      scopeProblem(view, at, index) ??
      memberProblem(view, at, index) ??
      focusProblem(view, at, index) ??
      linkProblem(view, at, index)
    if (found) return found
  }
  return undefined
}
