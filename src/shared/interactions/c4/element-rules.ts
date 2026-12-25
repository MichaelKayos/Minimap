/**
 * Fachregeln für Elemente und Beziehungen eines C4-Modells (Ticket 49): eindeutige
 * IDs, Grenzen nach Ebene ohne Kreis, Technik, Codebelege, Instanzen und die
 * Enden der Beziehungen. Jede Funktion liefert das erste Problem oder nichts.
 */
import { problem, type C4Element, type C4ElementKind, type C4Model, type C4Problem } from './model'
import { sourceOf } from './source'

/** Die Grenze je Art; `node` darf in einem Knoten liegen, muss aber nicht. */
const OWNER: Partial<Record<C4ElementKind, C4ElementKind>> = {
  container: 'system',
  component: 'container',
  code: 'component',
  node: 'node',
  infra: 'node',
  instance: 'node'
}

const NEEDS_TECHNOLOGY: ReadonlySet<C4ElementKind> = new Set(['container', 'component', 'code', 'node', 'infra'])

/** Doppelte IDs, je Liste für sich. */
export function duplicateIdProblem(model: C4Model): C4Problem | undefined {
  for (const list of ['elements', 'relations', 'views'] as const) {
    const ids = model[list].map((row) => row.id)
    const twice = ids.findIndex((id, index) => ids.indexOf(id) !== index)
    if (twice >= 0) return problem(`/${list}/${twice}/id`, 'duplicate_id')
  }
  return undefined
}

function boundaryProblem(element: C4Element, at: string, byId: ReadonlyMap<string, C4Element>): C4Problem | undefined {
  const owner = OWNER[element.kind]
  if (element.parent === undefined)
    return owner === undefined || element.kind === 'node' ? undefined : problem(`${at}/parent`, 'wrong_level')
  const parent = byId.get(element.parent)
  if (!parent) return problem(`${at}/parent`, 'unknown_parent')
  return parent.kind === owner ? undefined : problem(`${at}/parent`, 'wrong_level')
}

function referenceProblem(element: C4Element, at: string, byId: ReadonlyMap<string, C4Element>): C4Problem | undefined {
  if (element.kind !== 'instance') return element.ref === undefined ? undefined : problem(`${at}/ref`, 'instance_ref')
  const target = element.ref === undefined ? undefined : byId.get(element.ref)
  return target?.kind === 'system' || target?.kind === 'container' ? undefined : problem(`${at}/ref`, 'instance_ref')
}

function detailProblem(element: C4Element, at: string): C4Problem | undefined {
  if (NEEDS_TECHNOLOGY.has(element.kind) && element.technology === undefined)
    return problem(`${at}/technology`, 'missing_technology')
  const { source } = element
  return source === undefined || sourceOf(source) ? undefined : problem(`${at}/source`, 'invalid_source')
}

/** Liegt das Element über seine Grenzen in sich selbst? Nur bei bekannten Eltern sinnvoll. */
function inCycle(element: C4Element, byId: ReadonlyMap<string, C4Element>): boolean {
  const seen = new Set<string>([element.id])
  for (let parent = element.parent; parent !== undefined; parent = byId.get(parent)?.parent) {
    if (parent === element.id) return true
    if (seen.has(parent)) return false
    seen.add(parent)
  }
  return false
}

/** Grenzen, Verweise, Technik und Belege; danach Kreise in den Grenzen. */
export function elementProblem(model: C4Model, byId: ReadonlyMap<string, C4Element>): C4Problem | undefined {
  for (const [index, element] of model.elements.entries()) {
    const at = `/elements/${index}`
    const found =
      boundaryProblem(element, at, byId) ?? referenceProblem(element, at, byId) ?? detailProblem(element, at)
    if (found) return found
  }
  const circular = model.elements.findIndex((element) => inCycle(element, byId))
  return circular < 0 ? undefined : problem(`/elements/${circular}/parent`, 'parent_cycle')
}

/** Quelle und Ziel jeder Beziehung sind Elemente des Modells, ihr Beleg eine Stelle im Projekt. */
export function relationProblem(model: C4Model, byId: ReadonlyMap<string, C4Element>): C4Problem | undefined {
  for (const [index, relation] of model.relations.entries()) {
    if (!byId.has(relation.from)) return problem(`/relations/${index}/from`, 'unknown_endpoint')
    if (!byId.has(relation.to)) return problem(`/relations/${index}/to`, 'unknown_endpoint')
    if (relation.source !== undefined && !sourceOf(relation.source))
      return problem(`/relations/${index}/source`, 'invalid_source')
  }
  return undefined
}
