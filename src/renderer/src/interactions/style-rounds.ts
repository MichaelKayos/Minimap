/**
 * Bisherige Stände der Stilauswahl (agent-driven-interactions/48, gestaltung-c4.md „Früheren Stand wiederherstellen
 * und die Unterschiede zur Basis vor dem Versand zeigen“): Jede weitere Variante und jede Wiederherstellung hängt
 * einen nummerierten Stand an; eine Wiederherstellung überschreibt nichts, sondern ergibt einen neuen Stand mit
 * Verweis auf seine Herkunft. Dazu der Übertrag des Gemerkten auf eine neue Fassung derselben Frage. Rein; gemerkt
 * wird in `stores/style-memory.ts`, nur in der Oberfläche.
 */
import type { StyleFrame } from '../../../shared/interactions/quick/style'
import type { StyleDraft, StyleMemory, StyleRound } from './style-view'

/** So viele Stände merkt die Oberfläche je Frage und Fassung; ältere fallen vorn weg. */
export const MAX_ROUNDS = 20

const roundsOf = (memory: StyleMemory): StyleRound[] => memory.rounds ?? []

/** Hängt den Stand eines Entwurfs an, mit der nächsten Nummer. */
function appended(memory: StyleMemory, draft: StyleDraft, restoredFrom?: number): StyleMemory {
  const rounds = roundsOf(memory)
  const round: StyleRound = {
    n: (rounds.at(-1)?.n ?? 0) + 1,
    directionId: draft.directionId,
    layout: draft.layout,
    palette: draft.palette,
    typeface: draft.typeface,
    density: draft.density,
    locked: [...draft.locked],
    ...(restoredFrom !== undefined && { restoredFrom })
  }
  return { ...memory, rounds: [...rounds, round].slice(-MAX_ROUNDS) }
}

const sameRound = (round: StyleRound | undefined, draft: StyleDraft): boolean =>
  round !== undefined &&
  round.directionId === draft.directionId &&
  round.layout === draft.layout &&
  round.palette === draft.palette &&
  round.typeface === draft.typeface &&
  round.density === draft.density

/** Nach einer weiteren Variante: der Ausgang (falls er noch nicht der letzte Stand ist) und die Variante. */
export function withVariantRound(memory: StyleMemory, before: StyleDraft, after: StyleDraft): StyleMemory {
  const start = sameRound(roundsOf(memory).at(-1), before) ? memory : appended(memory, before)
  return appended(start, after)
}

/**
 * Stellt Stand `n` als neuen Stand her: Richtung, Eigenschaften und Fixierungen von damals, Bezug und Kommentar
 * von jetzt. `undefined`, wenn es den Stand nicht (mehr) gibt.
 */
export function restoreRound(
  memory: StyleMemory,
  draft: StyleDraft,
  n: number
): { draft: StyleDraft; memory: StyleMemory } | undefined {
  const round = roundsOf(memory).find((each) => each.n === n)
  if (!round) return undefined
  const start = sameRound(roundsOf(memory).at(-1), draft) ? memory : appended(memory, draft)
  const { n: _n, restoredFrom: _from, ...look } = round
  const restored: StyleDraft = { ...draft, ...look, locked: [...round.locked] }
  return { draft: restored, memory: appended(start, restored, n) }
}

/**
 * Das Gemerkte einer früheren Fassung für die neue: Entwürfe, gemerkter Stand und Stände nur für Richtungen, die
 * die neue Fassung noch hat.
 */
export function carriedMemory(frame: StyleFrame, memory: StyleMemory): StyleMemory {
  const known = new Set(frame.directions.map((direction) => direction.id))
  const edits = Object.fromEntries(Object.entries(memory.edits).filter(([id]) => known.has(id)))
  const rounds = roundsOf(memory).filter((round) => known.has(round.directionId))
  const pinned = memory.pinned && known.has(memory.pinned.directionId) ? memory.pinned : undefined
  return { edits, ...(pinned && { pinned }), ...(rounds.length > 0 && { rounds }) }
}
