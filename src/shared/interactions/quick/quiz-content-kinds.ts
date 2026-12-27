/**
 * Die Aufgabenarten aus Ticket 39 im Inhalt eines Quiz: Zuordnung, Reihenfolge, Lückentext und Bildmarkierung
 * (fuehrung.md, Quiz: „Erweiterungen sind Zuordnung, Reihenfolge, Lücken, Bildmarkierungen mit Tastaturalternative“).
 * Ihre Art steht immer ausdrücklich in `kind`; aus `correct` folgt sie nie.
 *
 * - Zuordnung: `prompts` mit Beschriftung und Ziel (`match`), `options` als Ziele; eine Option darf mehreren
 *   Vorgaben dienen.
 * - Reihenfolge: `options` in der gezeigten Reihenfolge, `correct` als Lösung; beide dürfen nicht gleich sein, sonst
 *   verriete die gezeigte Reihenfolge die Lösung.
 * - Lückentext: `text` mit Stellen `[[lücke]]`, `gaps` mit akzeptierten Texten; jede Lücke steht genau einmal im Text.
 * - Bildmarkierung: `image` (Pfad relativ zum Projekt, Textalternative `alt`), `regions` mit Beschriftung und Lage
 *   in Tausendsteln des Bildes, `correct` als richtige Bereiche. Die Beschriftungen sind die Textalternative: Jeder
 *   Bereich lässt sich auch ohne Bild und ohne Zeigegerät wählen.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'
import { breach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'

export const EXTENDED_QUIZ_KINDS = ['matching', 'ordering', 'cloze', 'hotspot'] as const
type ExtendedQuizKind = (typeof EXTENDED_QUIZ_KINDS)[number]

const integer = (min: number, max: number) => v.pipe(v.number(), v.safeInteger(), v.minValue(min), v.maxValue(max))
/** Lage im Bild in Tausendsteln seiner Breite bzw. Höhe. */
const permille = integer(0, 1_000)

/** Ein Pfad im Projekt; absolute Pfade und Schritte nach oben sind kein Ort im Projekt. */
const projectPath = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(500),
  v.check((path) => !/^(?:[A-Za-z]:|[\\/])/u.test(path) && !path.split(/[\\/]/u).includes('..'))
)

/** Die zusätzlichen Felder einer Aufgabe; was die Bewertung braucht, prüft danach das Modell (`readQuiz`). */
export const extendedItemFields = {
  prompts: v.optional(
    v.pipe(
      v.array(v.strictObject({ id: localIdSchema, label: filledText(200), match: localIdSchema })),
      v.minLength(2),
      v.maxLength(50)
    )
  ),
  text: v.optional(filledText(4_000)),
  gaps: v.optional(
    v.pipe(
      v.array(
        v.strictObject({
          id: localIdSchema,
          accepted: v.pipe(v.array(filledText(200)), v.minLength(1), v.maxLength(20))
        })
      ),
      v.minLength(1),
      v.maxLength(20)
    )
  ),
  image: v.optional(v.strictObject({ path: projectPath, alt: filledText(500) })),
  regions: v.optional(
    v.pipe(
      v.array(
        v.strictObject({
          id: localIdSchema,
          label: filledText(200),
          x: permille,
          y: permille,
          width: integer(1, 1_000),
          height: integer(1, 1_000)
        })
      ),
      v.minLength(2),
      v.maxLength(50)
    )
  )
}

type Fields = { [K in keyof typeof extendedItemFields]?: v.InferOutput<(typeof extendedItemFields)[K]> }
/** Was eine Aufgabe der neuen Arten trägt; `options` und `correct` teilt sie mit den Grundtypen. */
type ExtendedItem = Fields & {
  options?: { id: string; label: string }[] | undefined
  correct?: string[] | boolean | undefined
}

/** Felder des Modells je neuer Art, und welche davon Pflicht sind. */
export const EXTENDED_FIELDS: Readonly<Record<ExtendedQuizKind, readonly string[]>> = {
  matching: ['prompts', 'options', 'partial'],
  ordering: ['options', 'correct', 'partial'],
  cloze: ['text', 'gaps', 'normalize', 'partial'],
  hotspot: ['image', 'regions', 'correct', 'partial']
}

export const EXTENDED_REQUIRED: Readonly<Record<ExtendedQuizKind, readonly string[]>> = {
  matching: ['prompts', 'options'],
  ordering: ['options', 'correct'],
  cloze: ['text', 'gaps'],
  hotspot: ['image', 'regions', 'correct']
}

export const isExtendedKind = (kind: string): kind is ExtendedQuizKind =>
  (EXTENDED_QUIZ_KINDS as readonly string[]).includes(kind)

const GAP = /\[\[([^\]]*)\]\]/gu

/** Der Lückentext in Stücken: Text und Lücken in ihrer Reihenfolge. */
export function clozeSegments(text: string): ({ text: string } | { gap: string })[] {
  const segments: ({ text: string } | { gap: string })[] = []
  let at = 0
  for (const match of text.matchAll(GAP)) {
    if (match.index > at) segments.push({ text: text.slice(at, match.index) })
    segments.push({ gap: match[1] ?? '' })
    at = match.index + match[0].length
  }
  if (at < text.length) segments.push({ text: text.slice(at) })
  return segments
}

const idsOf = (list: readonly { id: string }[] | undefined) => (list ?? []).map((entry) => entry.id)

function repeatIn(list: readonly { id: string }[] | undefined, at: string): Refusal<'invalid_input'> | undefined {
  const twice = firstRepeat(idsOf(list))
  return twice === undefined ? undefined : breach(`${at}/${twice}/id`, 'unique_ids')
}

function matchingProblem(item: ExtendedItem, at: string) {
  const options = idsOf(item.options)
  const unknown = (item.prompts ?? []).findIndex((prompt) => !options.includes(prompt.match))
  return unknown < 0 ? undefined : breach(`${at}/prompts/${unknown}/match`, 'known_option')
}

function orderingProblem(item: ExtendedItem, at: string) {
  const options = idsOf(item.options)
  if (!Array.isArray(item.correct)) return breach(`${at}/correct`, 'wrong_type')
  const twice = firstRepeat(item.correct)
  if (twice !== undefined) return breach(`${at}/correct/${twice}`, 'unique_ids')
  const unknown = item.correct.findIndex((id) => !options.includes(id))
  if (unknown >= 0) return breach(`${at}/correct/${unknown}`, 'known_option')
  if (item.correct.length < options.length) return breach(`${at}/correct`, 'too_few')
  const shownSolved = item.correct.every((id, index) => options[index] === id)
  return shownSolved ? breach(`${at}/correct`, 'invalid_value') : undefined
}

function clozeProblem(item: ExtendedItem, at: string) {
  const gaps = idsOf(item.gaps)
  const marks = clozeSegments(item.text ?? '').flatMap((segment) => ('gap' in segment ? [segment.gap] : []))
  if (marks.some((mark) => !gaps.includes(mark))) return breach(`${at}/text`, 'known_option')
  const wrong = gaps.findIndex((id) => marks.filter((mark) => mark === id).length !== 1)
  return wrong < 0 ? undefined : breach(`${at}/gaps/${wrong}/id`, 'invalid_value')
}

function hotspotProblem(item: ExtendedItem, at: string) {
  const regions = item.regions ?? []
  for (const [index, region] of regions.entries()) {
    if (region.x + region.width > 1_000) return breach(`${at}/regions/${index}/width`, 'out_of_range')
    if (region.y + region.height > 1_000) return breach(`${at}/regions/${index}/height`, 'out_of_range')
  }
  if (!Array.isArray(item.correct)) return breach(`${at}/correct`, 'wrong_type')
  const twice = firstRepeat(item.correct)
  if (twice !== undefined) return breach(`${at}/correct/${twice}`, 'unique_ids')
  const unknown = item.correct.findIndex((id) => !regions.some((region) => region.id === id))
  return unknown < 0 ? undefined : breach(`${at}/correct/${unknown}`, 'known_option')
}

/** Der erste Verstoß einer Aufgabe der neuen Arten gegen ihre Regeln; Pfad ab der Aufgabe. */
export function extendedItemProblem(
  item: ExtendedItem,
  kind: ExtendedQuizKind,
  at: string
): Refusal<'invalid_input'> | undefined {
  const repeated =
    repeatIn(item.options, `${at}/options`) ??
    repeatIn(item.prompts, `${at}/prompts`) ??
    repeatIn(item.gaps, `${at}/gaps`) ??
    repeatIn(item.regions, `${at}/regions`)
  if (repeated) return repeated
  switch (kind) {
    case 'matching':
      return matchingProblem(item, at)
    case 'ordering':
      return orderingProblem(item, at)
    case 'cloze':
      return clozeProblem(item, at)
    case 'hotspot':
      return hotspotProblem(item, at)
  }
}

/** Die Felder des Modells aus 27 zu einer Aufgabe der neuen Arten; nur Kennungen, keine Texte. */
export function extendedModelFields(
  item: ExtendedItem & { partial?: unknown; normalize?: unknown },
  kind: ExtendedQuizKind,
  normalize: unknown
): Record<string, unknown> {
  const partial = item.partial === undefined ? {} : { partial: item.partial }
  const ids = (list: readonly { id: string }[] | undefined) => idsOf(list).map((id) => ({ id }))
  switch (kind) {
    case 'matching':
      return {
        prompts: (item.prompts ?? []).map(({ id, match }) => ({ id, match })),
        options: ids(item.options),
        ...partial
      }
    case 'ordering':
      return { items: ids(item.options), correct: item.correct, ...partial }
    case 'cloze':
      return { gaps: item.gaps ?? [], normalize: item.normalize ?? normalize, ...partial }
    case 'hotspot':
      return { regions: ids(item.regions), correct: item.correct, ...partial }
  }
}
