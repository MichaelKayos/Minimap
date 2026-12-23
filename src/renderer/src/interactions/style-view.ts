/**
 * Was die Stilauswahl im App-Rahmen ableitet (agent-driven-interactions/47, gestaltung-c4.md): den Entwurf aus den
 * gemerkten Werten, den Wechsel der Grundrichtung mit eigenem Entwurf je Richtung, Fixierungen, die einen Wechsel
 * und eine weitere Variante überstehen, und die Vorschau als Wörter. Alles bleibt lokal, bis der Nutzer sendet.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { ComposeValues } from '../../../shared/interactions/quick/compose-tree'
import {
  STYLE_PROPERTIES,
  STYLE_TARGETS,
  STYLE_VALUES,
  stylePayloadOf,
  type StyleDirection,
  type StyleFrame,
  type StyleLook,
  type StyleProperty,
  type StyleTarget
} from '../../../shared/interactions/quick/style'
import { affectedAreas, styleChanges } from '../../../shared/interactions/quick/style-rules'

/** Der Entwurf im Baustein: Richtung, Eigenschaften, Fixierungen, Bezug und Kommentar (auch leer). */
export interface StyleDraft extends StyleLook {
  directionId: string
  locked: StyleProperty[]
  target: StyleTarget
  comment: string
}

/** Ein gemerkter Stand zum Vergleich mit dem aktuellen Entwurf. */
interface StylePin extends StyleLook {
  directionId: string
}

/** Ein bisheriger Stand (Ticket 48): Nummer, Richtung, Eigenschaften, Fixierungen und, wenn wiederhergestellt, woraus. */
export interface StyleRound extends StylePin {
  n: number
  locked: StyleProperty[]
  restoredFrom?: number
}

/**
 * Was nur die Oberfläche je Frage und Fassung merkt: der eigene Entwurf je Richtung, der gemerkte Stand und die
 * bisherigen Stände (`style-rounds.ts`).
 */
export interface StyleMemory {
  edits: Record<string, StyleLook>
  pinned?: StylePin
  rounds?: StyleRound[]
}

export const emptyMemory = (): StyleMemory => ({ edits: {} })

const lookOf = (source: StyleLook): StyleLook => ({
  layout: source.layout,
  palette: source.palette,
  typeface: source.typeface,
  density: source.density
})

const directionOf = (frame: StyleFrame, id: string): StyleDirection | undefined =>
  frame.directions.find((direction) => direction.id === id)

/** Der Entwurf zu den gemerkten Werten; ohne passende Werte keiner (die erste Richtung ist dann nur Vorschau). */
export function draftOf(frame: StyleFrame, values: ComposeValues | undefined): StyleDraft | undefined {
  const payload = stylePayloadOf(frame, values)
  if (!payload) return undefined
  const { comment, ...rest } = payload
  return { ...rest, comment: comment ?? '' }
}

/** Was der Baustein zeigt: der Entwurf, sonst die erste Richtung als unverbindliche Vorschau. */
export function shownLook(frame: StyleFrame, draft: StyleDraft | undefined): StylePin {
  if (draft) return { ...lookOf(draft), directionId: draft.directionId }
  const first = frame.directions[0]
  return first
    ? { ...lookOf(first), directionId: first.id }
    : { directionId: '', layout: 'dashboard', palette: 'ink', typeface: 'sans', density: 'normal' }
}

/** Die Werte, die der Rahmen für einen Entwurf merkt; ein leerer Kommentar bleibt weg. */
export function valuesOf(draft: StyleDraft): ComposeValues {
  const { comment, locked, ...rest } = draft
  return { ...rest, locked: [...locked], ...(comment.trim() && { comment }) }
}

/**
 * Wechselt die Grundrichtung: Der Entwurf der bisherigen Richtung wird gemerkt, die neue bringt ihren eigenen
 * Entwurf oder ihre Vorgabe mit, und fixierte Eigenschaften behalten ihren Wert.
 */
export function switchDirection(
  frame: StyleFrame,
  draft: StyleDraft | undefined,
  memory: StyleMemory,
  nextId: string
): { draft: StyleDraft; memory: StyleMemory } | undefined {
  const next = directionOf(frame, nextId)
  if (!next) return undefined
  const edits = draft ? { ...memory.edits, [draft.directionId]: lookOf(draft) } : memory.edits
  const base = edits[nextId] ?? lookOf(next)
  const locked = draft?.locked ?? []
  const kept = Object.fromEntries(locked.map((property) => [property, draft?.[property]]))
  return {
    draft: {
      ...base,
      ...kept,
      directionId: nextId,
      locked: [...locked],
      target: draft?.target ?? 'page',
      comment: draft?.comment ?? ''
    },
    memory: { ...memory, edits }
  }
}

/** Setzt eine freie Eigenschaft; eine fixierte bleibt, wie sie ist. */
export function withProperty<P extends StyleProperty>(draft: StyleDraft, property: P, value: StyleLook[P]): StyleDraft {
  return draft.locked.includes(property) ? draft : { ...draft, [property]: value }
}

/** Fixiert eine Eigenschaft oder löst sie. */
export function toggledLock(draft: StyleDraft, property: StyleProperty): StyleDraft {
  const locked = draft.locked.includes(property)
    ? draft.locked.filter((each) => each !== property)
    : STYLE_PROPERTIES.filter((each) => each === property || draft.locked.includes(each))
  return { ...draft, locked }
}

/**
 * Eine weitere Variante: Die erste freie Eigenschaft geht zum nächsten benannten Wert, fixierte bleiben.
 * `undefined`, wenn alle fixiert sind.
 */
export function nextVariant(draft: StyleDraft): StyleDraft | undefined {
  const free = STYLE_PROPERTIES.find((property) => !draft.locked.includes(property))
  if (!free) return undefined
  const options: readonly string[] = STYLE_VALUES[free]
  const next = options[(options.indexOf(draft[free]) + 1) % options.length]
  return { ...draft, [free]: next }
}

/** Zurück zur Vorgabe der gewählten Richtung; fixierte Eigenschaften und der eigene Entwurf anderer bleiben. */
export function resetDirection(
  frame: StyleFrame,
  draft: StyleDraft,
  memory: StyleMemory
): { draft: StyleDraft; memory: StyleMemory } {
  const base = directionOf(frame, draft.directionId)
  const { [draft.directionId]: _old, ...edits } = memory.edits
  if (!base) return { draft, memory }
  const kept = Object.fromEntries(draft.locked.map((property) => [property, draft[property]]))
  return { draft: { ...draft, ...lookOf(base), ...kept }, memory: { ...memory, edits } }
}

/** Der gemerkte Stand zum Vergleich: der gezeigte Entwurf (oder die Vorschau). */
export const pinOf = (shown: StylePin): StylePin => ({ ...lookOf(shown), directionId: shown.directionId })

/** Merkt einen Stand oder vergisst ihn wieder. */
export function togglePin(memory: StyleMemory, shown: StylePin): StyleMemory {
  if (!memory.pinned) return { ...memory, pinned: pinOf(shown) }
  const { pinned: _old, ...rest } = memory
  return rest
}

/** Die Eigenschaften, in denen sich gemerkter Stand und Entwurf unterscheiden. */
export const changedProperties = (pin: StyleLook, look: StyleLook): StyleProperty[] =>
  STYLE_PROPERTIES.filter((property) => pin[property] !== look[property])

/** Ein Wert einer Eigenschaft als Wort. */
export const valueWord = (words: InteractionMessages, property: StyleProperty, value: string): string =>
  (words.style.values[property] as Record<string, string>)[value] ?? value

/** Die Abweichungen von der Grundrichtung als ein Feld der Vorschau (Ticket 48), mit betroffenen Flächen. */
function changesField(frame: StyleFrame, words: InteractionMessages, draft: StyleDraft): string {
  const checks = words.styleChecks
  const base = directionOf(frame, draft.directionId)
  const changes = base ? styleChanges(base, draft) : []
  if (changes.length === 0) return checks.unchanged
  const value = [
    ...changes.map((change) =>
      checks.change(
        words.style.properties[change.property],
        valueWord(words, change.property, change.from),
        valueWord(words, change.property, change.to)
      )
    ),
    checks.areas(affectedAreas(changes).map((area) => words.style.targets[area]))
  ].join('; ')
  return words.field(checks.changes(base?.label ?? draft.directionId), value)
}

/** Die Vorschau eines Entwurfs: Richtung, Eigenschaften mit Fixierung und der Kommentar mit seinem Bezug. */
export function stylePreviewOf(
  frame: StyleFrame,
  words: InteractionMessages,
  values: ComposeValues | undefined
): string | undefined {
  const draft = draftOf(frame, values)
  if (!draft) return undefined
  const style = words.style
  const direction = directionOf(frame, draft.directionId)?.label ?? draft.directionId
  const parts = [
    words.field(style.direction, direction),
    ...STYLE_PROPERTIES.map((property) => {
      const value = valueWord(words, property, draft[property])
      return words.field(style.properties[property], draft.locked.includes(property) ? style.lockedValue(value) : value)
    })
  ]
  parts.push(changesField(frame, words, draft))
  // Die Antwort trägt den Bezug immer, auch ohne Kommentar: Die Vorschau nennt ihn dann für sich.
  const target = style.targets[draft.target]
  const comment = draft.comment.trim()
  parts.push(comment ? words.field(style.commentOn(target), comment) : words.field(style.target, target))
  return words.listed(parts)
}

/** Ein gewählter Wert aus der Bedienung als Wert der Eigenschaft; ein fremder Wert ergibt keinen. */
export function propertyValue<P extends StyleProperty>(property: P, raw: string): StyleLook[P] | undefined {
  const values: readonly string[] = STYLE_VALUES[property]
  return values.includes(raw) ? (raw as StyleLook[P]) : undefined
}

/** Ein gewählter Bezug aus der Bedienung; ein fremder ergibt keinen. */
export const targetOf = (raw: string): StyleTarget | undefined => STYLE_TARGETS.find((target) => target === raw)
