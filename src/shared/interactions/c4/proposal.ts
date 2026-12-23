/**
 * Ein Vorschlag zum C4-Modell (agent-driven-interactions/51): Bearbeitungen wirken auf eine geprüfte Kopie und bilden
 * einen Vorschlag gegen die gebundene Fassung (`baseVersion`). Er merkt das Ausgangsmodell und die Änderungen in ihrer
 * Folge, damit er nach einer neueren Fassung auf Wunsch neu abgeglichen werden kann; still geschieht das nie.
 * Übernommen wird er im Hauptprozess gegen `baseVersion` (`c4/revision.ts`): eine neuere Fassung ist `conflict`.
 *
 * Die betroffenen Sichten sind die, deren aufgelöster Inhalt (Geltungsbereich, Elemente, Verbindungen) sich ändert,
 * dazu neue und entfernte. Die Navigation über die Ebenen zählt nicht.
 */
import { canonicalJson } from '../canonical-json'
import { applyC4Edit, applyC4Edits, type C4Edit, type C4EditRefusal } from './edit'
import type { C4Model } from './model'
import { resolveC4View } from './resolve'

export interface C4Proposal {
  /** Die Fassung der Interaktion, gegen die der Vorschlag gilt. */
  baseVersion: number
  /** Das Modell dieser Fassung. */
  base: C4Model
  /** Die Änderungen in ihrer Folge; jede war bei ihrer Aufnahme gültig. */
  edits: C4Edit[]
  /** Das Modell nach allen Änderungen. */
  model: C4Model
}

export const proposalOf = (baseVersion: number, base: C4Model): C4Proposal => ({
  baseVersion,
  base,
  edits: [],
  model: base
})

/** Nimmt die Änderung auf, wenn die Kandidatenfassung gültig ist; sonst bleibt der Vorschlag mit dem Grund. */
export function withEdit(
  proposal: C4Proposal,
  edit: C4Edit
): C4Proposal | { proposal: C4Proposal; refusal: C4EditRefusal } {
  const result = applyC4Edit(proposal.model, edit)
  if ('refusal' in result) return { proposal, refusal: result.refusal }
  return { ...proposal, edits: [...proposal.edits, edit], model: result.model }
}

/** Was eine Sicht zeigt, ohne die Wege zu Nachbarsichten. */
function shownOf(model: C4Model, viewId: string): string {
  const resolved = resolveC4View(model, viewId)
  if (!resolved) return ''
  const { view, scope, elements, links } = resolved
  return canonicalJson({ view, scope, elements, links })
}

/** Die Sichten, deren Inhalt sich von `before` zu `after` ändert, in der Reihenfolge von `before`, neue danach. */
export function affectedViews(before: C4Model, after: C4Model): string[] {
  const ids = [...new Set([...before.views, ...after.views].map(({ id }) => id))]
  return ids.filter((id) => shownOf(before, id) !== shownOf(after, id))
}

interface C4ProposalState {
  /** Eine neuere Fassung ist gezeigt: Übernahme erst nach dem Abgleich. */
  stale: boolean
  model: C4Model
  affected: string[]
}

export function proposalState(proposal: C4Proposal, shownVersion: number): C4ProposalState {
  return {
    stale: shownVersion !== proposal.baseVersion,
    model: proposal.model,
    affected: affectedViews(proposal.base, proposal.model)
  }
}

/**
 * Spielt die Änderungen auf dem Modell der Fassung `version` neu ab. Scheitert eine, bleibt der Vorschlag, wie er
 * war, und der Grund nennt sie (`applied` gelangen davor).
 */
export function rebaseProposal(
  proposal: C4Proposal,
  version: number,
  base: C4Model
): { proposal: C4Proposal } | { refusal: C4EditRefusal; applied: number } {
  const replayed = applyC4Edits(base, proposal.edits)
  if ('refusal' in replayed) return { refusal: replayed.refusal, applied: 'applied' in replayed ? replayed.applied : 0 }
  return { proposal: { baseVersion: version, base, edits: proposal.edits, model: replayed.model } }
}

/** Die Gründe, die die Übernahme als Wort nennt; jeder andere Grund des Hauptprozesses ist `other`. */
const C4_ADOPT_REASONS = ['conflict', 'closed', 'expired', 'unsupported', 'invalid_input', 'other'] as const
export type C4AdoptReason = (typeof C4_ADOPT_REASONS)[number]

/** Ein Grund der Übernahme aus der geschlossenen Menge. */
export const adoptReasonOf = (reason: string): C4AdoptReason =>
  C4_ADOPT_REASONS.find((each) => each === reason) ?? 'other'
