/**
 * Die Hinweise der Modellprüfung (agent-driven-interactions/52, specs/gestaltung-c4.md „Vom Befund zum Auftrag“: „Die
 * Prüfung trennt blockierende Modellfehler von Hinweisen wie Zyklen in den fachlichen Beziehungen, ungenutzten
 * Elementen, unklaren Aktionen und fehlender Evidenz“). Rein; ein Modell mit Hinweisen bleibt gültig.
 *
 * Jeder Hinweis trägt eine stabile ID `<art>.<ziel>`: Ziel ist die ID des Elements, der Beziehung oder der Sicht, bei
 * einem Zyklus seine kleinste Beziehungs-ID. Die ID hängt so nie an einer Reihenfolge, und derselbe Befund hat in
 * jeder Fassung mit denselben IDs dieselbe ID. Nur diese IDs gehen mit einem Auftrag hinaus (`order.ts`).
 *
 * Belegbefunde kommen aus `evidence.ts`: fehlend und veraltet getrennt, ein ungeprüfter Pfad ist kein Fehler des
 * Belegs, sondern eine Lücke der Freigabe.
 */
import type { C4Evidence, EvidenceState } from './evidence'
import { c4Hints } from './hints'
import type { C4Model } from './model'

export const C4_FINDING_KINDS = [
  'assumption',
  'missing_evidence',
  'stale_evidence',
  'unchecked_path',
  'unused_element',
  'hidden_relation',
  'vague_action',
  'large_view',
  'relation_cycle'
] as const
export type C4FindingKind = (typeof C4_FINDING_KINDS)[number]

export interface C4Finding {
  id: string
  kind: C4FindingKind
  /** Element, Beziehung oder Sicht; beim Zyklus seine kleinste Beziehungs-ID. */
  target: string
  /** Nur beim Zyklus: die Beziehungen in Laufrichtung. */
  relations?: string[]
}

/** Ab so vielen Mitgliedern lohnt ein kleinerer Ausschnitt (wie im Clickdummy). */
const LARGE_VIEW = 12

/** Aktionen, die nichts über die Beziehung sagen. */
const VAGUE_ACTIONS = new Set(['nutzt', 'verwendet', 'ruft auf', 'uses', 'calls', 'use', 'call'])

/** Elementarten, die eine Quelle haben sollten; Personen, Knoten und Instanzen nicht. */
const SOURCED_KINDS = new Set(['system', 'container', 'component', 'code'])

const EVIDENCE_FINDINGS: Partial<Record<EvidenceState, C4FindingKind>> = {
  missing: 'missing_evidence',
  stale: 'stale_evidence',
  unchecked: 'unchecked_path'
}

const finding = (kind: C4FindingKind, target: string): C4Finding => ({ id: `${kind}.${target}`, kind, target })

function elementFindings(model: C4Model, evidence: C4Evidence): C4Finding[] {
  const shown = new Set(model.views.flatMap((view) => view.members))
  const stateOf = new Map(evidence.elements.map((element) => [element.id, element.state]))
  return model.elements.flatMap((element) => {
    const state = stateOf.get(element.id)
    const fromEvidence = state && EVIDENCE_FINDINGS[state]
    return [
      ...(element.source === undefined && SOURCED_KINDS.has(element.kind) ? [finding('assumption', element.id)] : []),
      ...(fromEvidence ? [finding(fromEvidence, element.id)] : []),
      ...(!shown.has(element.id) && element.kind !== 'node' ? [finding('unused_element', element.id)] : [])
    ]
  })
}

function relationFindings(model: C4Model): C4Finding[] {
  const shown = new Set(model.views.flatMap((view) => view.links))
  return model.relations.flatMap((relation) => [
    ...(shown.has(relation.id) ? [] : [finding('hidden_relation', relation.id)]),
    ...(VAGUE_ACTIONS.has(relation.label.trim().toLowerCase()) ? [finding('vague_action', relation.id)] : [])
  ])
}

/**
 * Je Zyklus ein Hinweis, benannt nach seiner kleinsten Beziehungs-ID und mit ihr beginnend: Wo die Suche den Kreis
 * betritt, hängt an der Reihenfolge im Modell, die ID nicht. Derselbe Kreis über zwei Rückkanten zählt einmal.
 */
function cycleFindings(model: C4Model): C4Finding[] {
  const found = new Map<string, C4Finding>()
  for (const { relations } of c4Hints(model)) {
    const smallest = [...relations].sort()[0]
    if (smallest === undefined) continue
    const start = relations.indexOf(smallest)
    const rotated = [...relations.slice(start), ...relations.slice(0, start)]
    const one = { ...finding('relation_cycle', smallest), relations: rotated }
    if (!found.has(one.id)) found.set(one.id, one)
  }
  return [...found.values()]
}

/** Alle Hinweise: je Element, je Beziehung, je Sicht, dann die Zyklen. */
export function c4Findings(model: C4Model, evidence: C4Evidence): C4Finding[] {
  const views = model.views
    .filter((view) => view.members.length > LARGE_VIEW)
    .map((view) => finding('large_view', view.id))
  return [...elementFindings(model, evidence), ...relationFindings(model), ...views, ...cycleFindings(model)]
}
