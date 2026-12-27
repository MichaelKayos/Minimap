/**
 * Ein lokaler Entwurf über eine neue Fassung hinweg (agent-driven-interactions/17, Q19, Q25): Eine ganze Fassung
 * oder ein Teilupdate ersetzt nur, was sich geändert hat; was der Nutzer sonst eingab, bleibt. Ein gemeinsamer
 * Weg für jeden Baustein, verglichen am Modell des Rahmens (`frameQuestionOf`), nicht am Typ:
 *
 * - Ein Wert bleibt, solange die neue Fassung ihn annimmt (dieselben Prüfungen wie beim Wählen: Option angeboten,
 *   Blatt vorhanden und `draftFits`, ganzer Entwurf `fitsValues`); sonst fällt er weg. Ein ganzer Entwurf darf sich
 *   vorher umsetzen lassen (`carryValues`, Ticket 48: eine Stilauswahl ohne ihre Richtung wechselt auf die erste,
 *   fixierte Werte bleiben); er ist dann zur erneuten Prüfung markiert.
 * - Ein Wert, dessen Abschnitt sich änderte, ist zur erneuten Prüfung markiert (`recheck`): das Blatt oder die
 *   Option selbst, ein Abschnitt darüber (etwa der Schritt) oder ein Abschnitt ohne Eingabe daneben (Quellen,
 *   Daten), dazu eine geänderte Empfehlung. Ein Entwurf ohne eigene Abschnitte (Stilauswahl) gilt als ein Ganzes.
 * - Eine Fragerunde (Ticket 15) bringt ihre Grundlage je Antwort selbst mit: Sie wandert unverändert, und
 *   `paths.ts` zeigt eine geänderte Empfehlung oder Voraussetzung als veraltet.
 *
 * Ein Abschnitt ist jedes Objekt mit einer Kennung `id`. Rein, ohne Uhr.
 */
import { canonicalJson, sameJson } from './canonical-json'
import type { CheckpointView } from './checkpoint'
import { draftOfView, draftView, type LocalDraft } from './frame'
import { frameQuestionOf, type FrameQuestion } from './frame-question'
import type { Interaction } from './interaction'
import { quickTypeOf } from './quick/index'
import { draftFits, leafOf, leavesOf, type ComposeValues } from './quick/compose-tree'
import { isRecord } from '../util/as-object'

/** Ein Abschnitt des Modells: sein Inhalt, der eigene Teil ohne Unterabschnitte und die Abschnitte darüber. */
interface Section {
  full: string
  own: string
  /** Die Kennungen der Abschnitte darüber, der oberste zuerst. */
  above: string[]
}

const idOf = (value: unknown): string | undefined =>
  isRecord(value) && typeof value['id'] === 'string' ? value['id'] : undefined

/** Der Wert, in dem jeder Unterabschnitt nur noch als Verweis steht. */
function ownPart(value: unknown, top: boolean): unknown {
  const id = idOf(value)
  if (!top && id !== undefined) return { section: id }
  if (Array.isArray(value)) return value.map((item) => ownPart(item, false))
  if (!isRecord(value)) return value
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, ownPart(item, false)]))
}

/** Alle Abschnitte mit eindeutiger Kennung; eine doppelte Kennung zählt nicht als Abschnitt. */
function sectionsOf(model: unknown): Map<string, Section> {
  const found = new Map<string, Section | 'twice'>()
  const walk = (value: unknown, above: string[]): void => {
    const id = idOf(value)
    if (id !== undefined)
      found.set(
        id,
        found.has(id) ? 'twice' : { full: canonicalJson(value), own: canonicalJson(ownPart(value, true)), above }
      )
    const below = id === undefined ? above : [...above, id]
    if (Array.isArray(value)) for (const item of value) walk(item, below)
    else if (isRecord(value)) for (const item of Object.values(value)) walk(item, below)
  }
  walk(model, [])
  return new Map([...found].flatMap(([id, section]) => (section === 'twice' ? [] : [[id, section] as const])))
}

/** Die Kennungen, unter denen ein Entwurf Werte trägt: Blätter eines Baums oder die Optionen der Frage. */
const inputsOf = (shown: FrameQuestion): string[] =>
  shown.compose ? leavesOf(shown.compose).map(({ id }) => id) : shown.question.options.map(({ id }) => id)

/** Welche der Kennungen `keys` sich zwischen den Fassungen so änderten, dass ihr Wert neu zu prüfen ist. */
function affectedInputs(before: FrameQuestion, after: FrameQuestion, keys: readonly string[]): string[] {
  const old = sectionsOf(before)
  const next = sectionsOf(after)
  const inputs = new Set(inputsOf(after))
  const changed = [...next].filter(([id, section]) => old.get(id)?.full !== section.full)
  // Ein geänderter Abschnitt ohne Eingabe darin (Quellen, Daten, Optionen eines Blatts) betrifft seine Nachbarn;
  // Titel und Text der Frage selbst betreffen nur, was unter ihr steht.
  const contexts = changed.filter(
    ([id]) =>
      id !== after.question.id && !inputs.has(id) && ![...inputs].some((input) => next.get(input)?.above.includes(id))
  )
  return keys.filter((key) => {
    const section = next.get(key)
    if (!section) return !sameJson(before, after)
    if (old.get(key)?.full !== section.full) return true
    const chain = section.above
    if (chain.some((id) => old.get(id)?.own !== next.get(id)?.own)) return true
    return contexts.some(([, context]) => {
      const parent = context.above.at(-1)
      return parent === undefined || parent === key || chain.includes(parent)
    })
  })
}

/** Die Werte eines Baums, die die neue Fassung annimmt. */
function keptValues(after: Interaction, shown: FrameQuestion, values: ComposeValues): ComposeValues | undefined {
  if (!shown.compose) {
    const type = quickTypeOf(after.content.type)
    if (type?.fitsValues?.(after.content, values)) return values
    // Ein ganzer Entwurf, der so nicht mehr passt, darf sich umsetzen lassen (Stilauswahl, Ticket 48).
    return type?.carryValues?.(after.content, values)
  }
  const compose = shown.compose
  const kept = Object.entries(values).filter(([id, value]) => {
    const leaf = leafOf(compose, id)
    return leaf !== undefined && draftFits(leaf, value)
  })
  return kept.length > 0 ? Object.fromEntries(kept) : undefined
}

/** Die Kennungen, unter denen ein Entwurf Werte trägt; ein ganzer Entwurf ohne Abschnitte heißt wie die Frage. */
function keysOf(draft: LocalDraft, shown: FrameQuestion): string[] {
  if (draft.optionId !== undefined) return [draft.optionId]
  if (!draft.values) return []
  return shown.compose ? Object.keys(draft.values) : [shown.question.id]
}

/** Die Option des Entwurfs, wenn die neue Fassung sie noch zeigt. */
function keptOption(shown: FrameQuestion, optionId: string | undefined): string | undefined {
  if (optionId === undefined || shown.compose) return undefined
  return shown.question.options.some(({ id }) => id === optionId) ? optionId : undefined
}

/** Was die neue Fassung vom Entwurf annimmt, ohne Markierungen. */
function keptDraft(after: Interaction, shown: FrameQuestion, draft: LocalDraft): LocalDraft {
  const optionId = keptOption(shown, draft.optionId)
  const values = draft.values && keptValues(after, shown, draft.values)
  return { version: after.version, ...(optionId !== undefined && { optionId }), ...(values && { values }) }
}

/** Die Kennungen, die die neue Fassung zur erneuten Prüfung markiert: Abschnitt, Quelle oder Empfehlung geändert. */
function changedKeys(old: FrameQuestion, shown: FrameQuestion, carried: LocalDraft, keys: string[]): string[] {
  const option = old.recommendedId !== shown.recommendedId ? carried.optionId : undefined
  // Ein ganzer Entwurf ohne Abschnitte (Stilauswahl) hängt am ganzen Modell.
  const whole = carried.values !== undefined && !shown.compose
  const affected = whole ? (sameJson(old, shown) ? [] : keys) : affectedInputs(old, shown, keys)
  return option === undefined ? affected : [...affected, option]
}

/**
 * Der Entwurf von `before` für die Fassung von `after`; `undefined`, wenn nichts davon passt. Markierungen einer
 * früheren Übernahme bleiben, solange ihr Wert bleibt.
 */
export function carryDraft(before: Interaction, after: Interaction, draft: LocalDraft): LocalDraft | undefined {
  const old = frameQuestionOf(before)
  const shown = frameQuestionOf(after)
  if (!old || !shown || draft.version !== before.version) return undefined
  if (draft.round) return shown.grilling ? { version: after.version, round: draft.round } : undefined
  const carried = keptDraft(after, shown, draft)
  const keys = keysOf(carried, shown)
  if (keys.length === 0) return undefined
  const marked = new Set([...(draft.recheck ?? []), ...changedKeys(old, shown, carried, keys)])
  const recheck = keys.filter((key) => marked.has(key))
  return recheck.length > 0 ? { ...carried, recheck } : carried
}

/**
 * Die gespeicherte Ansicht für die neue Fassung: der Entwurf getragen wie oben. Der Checkpoint eines Gastes gilt nur
 * für sein Paket und damit seine Fassung und fällt weg. Quizversuch, abgegebene Versuche und Berichtsauswahl bleiben,
 * wie sie sind: Sie tragen ihre eigene Fassung oder Revision und bleiben ihr zugeordnet.
 */
export function carryView(before: Interaction, after: Interaction, view: CheckpointView): CheckpointView {
  const { step: _step, branches: _branches, round: _round, guest: _guest, ...kept } = view
  const old = frameQuestionOf(before)?.question.id
  const id = frameQuestionOf(after)?.question.id
  const draft = old === undefined ? undefined : draftOfView(view, old)
  const carried = draft && id !== undefined ? carryDraft(before, after, draft) : undefined
  const base = carried && id !== undefined ? draftView(id, carried) : { branches: { active: {}, inactive: {} } }
  return { ...kept, ...base }
}
