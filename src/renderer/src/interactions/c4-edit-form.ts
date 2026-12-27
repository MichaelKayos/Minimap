/**
 * Die Formulare des C4-Editors (agent-driven-interactions/51) als reine Daten: Entwürfe mit Textfeldern je Element,
 * Beziehung und Sicht, daraus die Änderung für den Vorschlag. Leere optionale Felder fallen weg, Pflichtfelder bleiben
 * auch leer stehen, damit die Modellprüfung die Stelle nennt. Die Schrittliste eines Ablaufs ordnet nach Stelle, weil
 * dieselbe Beziehung mehrmals vorkommen darf.
 */
import type { C4Edit, C4EditRefusal } from '../../../shared/interactions/c4/edit'
import type {
  C4Element,
  C4ElementKind,
  C4Model,
  C4Relation,
  C4View,
  C4ViewKind
} from '../../../shared/interactions/c4/model'

/** Die Reiter des C4-Editors: je Eintragsart ein Formular, dazu die Werkzeuge für das ganze Modell. */
export type C4EditTab = 'element' | 'relation' | 'view' | 'derive' | 'json' | 'fresh'

interface ElementDraft {
  id: string
  kind: C4ElementKind
  label: string
  description: string
  technology: string
  parent: string
  source: string
  ref: string
}

interface RelationDraft {
  id: string
  from: string
  to: string
  label: string
  protocol: string
  source: string
}

interface ViewDraft {
  id: string
  kind: C4ViewKind
  title: string
  scope: string
  environment: string
  members: string[]
  links: string[]
}

/** Nur gesetzte optionale Felder, getrimmt. */
function optional<K extends string>(fields: Record<K, string>): Partial<Record<K, string>> {
  const kept: Partial<Record<K, string>> = {}
  for (const key of Object.keys(fields) as K[]) {
    const value = fields[key].trim()
    if (value) kept[key] = value
  }
  return kept
}

export const elementDraftOf = (element?: C4Element): ElementDraft => ({
  id: element?.id ?? '',
  kind: element?.kind ?? 'system',
  label: element?.label ?? '',
  description: element?.description ?? '',
  technology: element?.technology ?? '',
  parent: element?.parent ?? '',
  source: element?.source ?? '',
  ref: element?.ref ?? ''
})

export function elementEditOf(draft: ElementDraft): C4Edit {
  const { id, kind, label, description, technology, parent, source, ref } = draft
  return {
    op: 'element',
    element: {
      id: id.trim(),
      kind,
      label: label.trim(),
      description: description.trim(),
      ...optional({ technology, parent, source, ref })
    }
  }
}

export const relationDraftOf = (relation?: C4Relation, model?: C4Model): RelationDraft => ({
  id: relation?.id ?? '',
  from: relation?.from ?? model?.elements[0]?.id ?? '',
  to: relation?.to ?? model?.elements[0]?.id ?? '',
  label: relation?.label ?? '',
  protocol: relation?.protocol ?? '',
  source: relation?.source ?? ''
})

export function relationEditOf(draft: RelationDraft): C4Edit {
  const { id, from, to, label, protocol, source } = draft
  return {
    op: 'relation',
    relation: { id: id.trim(), from, to, label: label.trim(), protocol: protocol.trim(), ...optional({ source }) }
  }
}

export const viewDraftOf = (view?: C4View): ViewDraft => ({
  id: view?.id ?? '',
  kind: view?.kind ?? 'context',
  title: view?.title ?? '',
  scope: view?.scope ?? '',
  environment: view?.environment ?? '',
  members: [...(view?.members ?? [])],
  links: [...(view?.links ?? [])]
})

export function viewEditOf(draft: ViewDraft): C4Edit {
  const { id, kind, title, scope, environment, members, links } = draft
  return {
    op: 'view',
    view: { id: id.trim(), kind, title: title.trim(), ...optional({ scope, environment }), members, links }
  }
}

/** Verschiebt den Schritt an `from` nach `to`; außerhalb der Liste bleibt sie, wie sie ist. */
export function movedStep(links: readonly string[], from: number, to: number): string[] {
  if (from < 0 || to < 0 || from >= links.length || to >= links.length) return [...links]
  const next = [...links]
  const [step] = next.splice(from, 1)
  if (step !== undefined) next.splice(to, 0, step)
  return next
}

/** Hängt die Beziehung als Schritt an und nimmt ihre Enden in die Sicht auf. */
export function withStep(draft: ViewDraft, relation: C4Relation): ViewDraft {
  const ends = [relation.from, relation.to].filter((id) => !draft.members.includes(id))
  return { ...draft, links: [...draft.links, relation.id], members: [...draft.members, ...ends] }
}

/** Schaltet ein Element der Sicht an oder aus; ein neues kommt ans Ende. */
export function toggledMember(draft: ViewDraft, id: string): ViewDraft {
  const members = draft.members.includes(id) ? draft.members.filter((member) => member !== id) : [...draft.members, id]
  return { ...draft, members }
}

/** Ein Grund als Wort mit Stelle: die Regel aus der Bearbeitung oder der Modellprüfung. */
export function refusalText(
  words: { rules: Record<C4EditRefusal['rule'], string>; refusal: (word: string, path: string) => string },
  refusal: Pick<C4EditRefusal, 'rule' | 'path'>
): string {
  return words.refusal(words.rules[refusal.rule], refusal.path)
}
