/**
 * Ein C4-Modell bearbeiten (agent-driven-interactions/51, specs/gestaltung-c4.md „Modellieren und navigieren“):
 * Elemente, Beziehungen und Sichten anlegen, ändern und entfernen, einen Schritt im Ablauf verschieben oder das
 * ganze Modell ersetzen (geprüfter JSON-Import, neues Modell). Jede Änderung baut eine Kandidatenfassung und prüft sie
 * ganz mit `reviseC4Model`; scheitert sie, bleibt das vorige Modell samt Stelle und Regel.
 *
 * IDs sind stabil: Ändern heißt dieselbe ID mit neuen Feldern, darum wirkt eine Umbenennung in jeder Sicht, die das
 * Element zeigt. Entfernen verlangt, dass nichts mehr darauf verweist (`referenced` an der ersten verweisenden Stelle);
 * die Modellprüfung allein meldete nur das fehlende Ziel an der verweisenden Stelle.
 */
import type { Refused } from '../../file-problem'
import { reviseC4Model, type C4Refusal } from './read'
import type { C4Hint } from './hints'
import type { C4Element, C4Model, C4Relation, C4Rule, C4View } from './model'

/** Regeln der Bearbeitung neben den Regeln des Modells (`C4_RULES`). */
export const C4_EDIT_RULES = [
  /** Das Element oder die Beziehung wird noch verwendet: Grenze, Instanz, Beziehung oder Sicht. */
  'referenced',
  /** Die Änderung nennt eine ID, die das Modell nicht hat. */
  'unknown_target',
  /** Die Verschiebung nennt eine Stelle außerhalb der Schritte. */
  'unknown_step'
] as const
export type C4EditRule = (typeof C4_EDIT_RULES)[number]

export interface C4EditRefusal extends Refused<'invalid_input'> {
  path: string
  rule: C4Rule | C4EditRule
}

/** Eine Änderung am Modell; `element`, `relation` und `view` legen an oder ersetzen den Eintrag mit derselben ID. */
export type C4Edit =
  | { op: 'element'; element: C4Element }
  | { op: 'relation'; relation: C4Relation }
  | { op: 'view'; view: C4View }
  | { op: 'remove_element'; id: string }
  | { op: 'remove_relation'; id: string }
  | { op: 'remove_view'; id: string }
  | { op: 'move_step'; viewId: string; from: number; to: number }
  | { op: 'replace'; model: C4Model }

export type C4EditRevision = { model: C4Model; hints: C4Hint[] } | { model: C4Model; refusal: C4EditRefusal }

const refused = (path: string, rule: C4EditRule): C4EditRefusal => ({ reason: 'invalid_input', path, rule })

/** Ersetzt den Eintrag mit derselben ID an seiner Stelle oder hängt ihn an. */
function upsert<T extends { id: string }>(rows: readonly T[], row: T): T[] {
  const at = rows.findIndex((item) => item.id === row.id)
  return at < 0 ? [...rows, row] : rows.map((item, index) => (index === at ? row : item))
}

/** Jede Stelle, die ein Element nennt, mit dem genannten: Grenze und Instanz, dann Beziehungen, dann Sichten. */
function elementMentions(model: C4Model): [path: string, id: string | undefined][] {
  return [
    ...model.elements.flatMap((element, index): [string, string | undefined][] => [
      [`/elements/${index}/parent`, element.parent],
      [`/elements/${index}/ref`, element.ref]
    ]),
    ...model.relations.flatMap((relation, index): [string, string][] => [
      [`/relations/${index}/from`, relation.from],
      [`/relations/${index}/to`, relation.to]
    ]),
    ...model.views.flatMap((view, index): [string, string | undefined][] => [
      [`/views/${index}/scope`, view.scope],
      ...view.members.map((member, position): [string, string] => [`/views/${index}/members/${position}`, member])
    ])
  ]
}

/** Die erste Stelle, die noch auf das Element verweist. */
const elementUse = (model: C4Model, id: string): string | undefined =>
  elementMentions(model).find(([, mentioned]) => mentioned === id)?.[0]

/** Die erste Sicht, die die Beziehung noch zeigt. */
function relationUse(model: C4Model, id: string): string | undefined {
  for (const [index, view] of model.views.entries()) {
    const link = view.links.indexOf(id)
    if (link >= 0) return `/views/${index}/links/${link}`
  }
  return undefined
}

type Candidate = C4Model | C4EditRefusal

function removed(model: C4Model, list: 'elements' | 'relations' | 'views', id: string): Candidate {
  if (!model[list].some((row) => row.id === id)) return refused(`/${list}`, 'unknown_target')
  const use = list === 'elements' ? elementUse(model, id) : list === 'relations' ? relationUse(model, id) : undefined
  if (use !== undefined) return refused(use, 'referenced')
  return { ...model, [list]: model[list].filter((row) => row.id !== id) }
}

function movedStep(model: C4Model, viewId: string, from: number, to: number): Candidate {
  const index = model.views.findIndex((view) => view.id === viewId)
  const view = model.views[index]
  if (!view) return refused('/views', 'unknown_target')
  const inRange = (position: number) => Number.isInteger(position) && position >= 0 && position < view.links.length
  if (!inRange(from)) return refused(`/views/${index}/links/${from}`, 'unknown_step')
  if (!inRange(to)) return refused(`/views/${index}/links/${to}`, 'unknown_step')
  const links = [...view.links]
  const [step] = links.splice(from, 1)
  if (step !== undefined) links.splice(to, 0, step)
  return { ...model, views: model.views.map((item, at) => (at === index ? { ...view, links } : item)) }
}

function candidateOf(model: C4Model, edit: C4Edit): Candidate {
  switch (edit.op) {
    case 'element':
      return { ...model, elements: upsert(model.elements, edit.element) }
    case 'relation':
      return { ...model, relations: upsert(model.relations, edit.relation) }
    case 'view':
      return { ...model, views: upsert(model.views, edit.view) }
    case 'remove_element':
      return removed(model, 'elements', edit.id)
    case 'remove_relation':
      return removed(model, 'relations', edit.id)
    case 'remove_view':
      return removed(model, 'views', edit.id)
    case 'move_step':
      return movedStep(model, edit.viewId, edit.from, edit.to)
    case 'replace':
      return edit.model
  }
}

/** Eine Änderung: die geprüfte Kandidatenfassung oder das unveränderte Modell mit Grund. */
export function applyC4Edit(model: C4Model, edit: C4Edit): C4EditRevision {
  const candidate = candidateOf(model, edit)
  if ('reason' in candidate) return { model, refusal: candidate }
  const revised = reviseC4Model(model, candidate)
  return 'refusal' in revised ? { model, refusal: revised.refusal satisfies C4Refusal } : revised
}

/**
 * Die Änderungen der Reihe nach auf `base`. Hält an der ersten abgewiesenen an: dann `base` unverändert, der Grund
 * und wie viele davor gelangen (`applied`). So lässt sich ein Vorschlag auf eine neue Fassung neu abgleichen.
 */
export function applyC4Edits(
  base: C4Model,
  edits: readonly C4Edit[]
): C4EditRevision | { model: C4Model; refusal: C4EditRefusal; applied: number } {
  let current: C4EditRevision = applyC4Edit(base, { op: 'replace', model: base })
  for (const [index, edit] of edits.entries()) {
    const next = applyC4Edit(current.model, edit)
    if ('refusal' in next) return { model: base, refusal: next.refusal, applied: index }
    current = next
  }
  return current
}
