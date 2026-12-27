/**
 * Kurztyp `choice`: eine Einzelentscheidung (specs/mcp/README.md, Auswahlhilfe).
 * Eingabe `question` und `options` mit `id` und `label`; Ergebnis `optionId`
 * aus den angebotenen IDs. Die Form ist die frühere v1-Auswahlfrage aus
 * vertrag.md: `question` darf fehlen, `description` je Option und
 * `recommendedId` bleiben erlaubt. Eine Empfehlung ist keine Vorauswahl.
 * Mit eigenem Nutzschema liefert die Antwort weiter die Form dieses Schemas.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { checkAnswer, type AnswerSchema } from '../answer-schema'
import { filledText, localIdSchema } from '../ids'
import { breach } from '../reasons'
import type { QuickType } from './quick-type'

const choiceContent = v.strictObject({
  type: v.literal('choice'),
  question: v.optional(filledText(2_000)),
  options: v.pipe(
    v.array(v.strictObject({ id: localIdSchema, label: filledText(200), description: v.optional(filledText(2_000)) })),
    v.minLength(2),
    v.maxLength(50)
  ),
  recommendedId: v.optional(localIdSchema)
})

type ChoiceContent = v.InferOutput<typeof choiceContent>

/** Die Stelle der ersten ID, die schon vorkam (auch für `compose.ts`). */
export function firstRepeat(ids: readonly string[]): number | undefined {
  const seen = new Set<string>()
  for (const [index, id] of ids.entries()) {
    if (seen.has(id)) return index
    seen.add(id)
  }
  return undefined
}

/** Ein Schlüssel als Teil eines JSON-Pointers. */
const pointerKey = (key: string): string => key.replaceAll('~', '~0').replaceAll('/', '~1')

/** So lang ist ein Titel höchstens (`createFrameSchema`); eine längere Frage kürzt der Titel. */
const TITLE_MAX = 200

const offers = (content: ChoiceContent, id: unknown): boolean => content.options.some((option) => option.id === id)

/**
 * Das Feld der Antwort: `optionId` im Kurzformat. Ein eigenes Nutzschema
 * bestimmt die Form (vertrag.md, ausführliches Beispiel: `variant`): das erste
 * seiner Felder, unter dem es jede Option annimmt. Felder mit `enum` oder
 * `const` gehen vor, dann ein Feld `optionId`, dann die übrigen in der
 * Reihenfolge des Schemas; zuletzt `optionId` als zusätzliches Feld; sonst
 * keines. Nur Namen, die als lokale ID taugen: Der App-Rahmen zeigt das Feld
 * als ID der Frage (Ticket 11).
 */
function answerKey(content: ChoiceContent, schema: AnswerSchema | undefined): string | undefined {
  if (!schema) return 'optionId'
  const fields = schema.type === 'object' ? Object.entries(schema.properties ?? {}) : []
  const listed = ([, node]: [string, AnswerSchema]) => node.enum !== undefined || node.const !== undefined
  const named = ([key]: [string, AnswerSchema]) => key === 'optionId'
  const rest = (field: [string, AnswerSchema]) => !listed(field) && !named(field)
  const ranked = [...fields.filter(listed), ...fields.filter(named), ...fields.filter(rest)].map(([key]) => key)
  return [...ranked, 'optionId'].find(
    (key) => v.is(localIdSchema, key) && content.options.every((option) => !checkAnswer(schema, { [key]: option.id }))
  )
}

export const choiceType: QuickType<'choice', ChoiceContent> = {
  type: 'choice',
  content: choiceContent,
  rules(content) {
    const twice = firstRepeat(content.options.map((option) => option.id))
    if (twice !== undefined) return breach(`/content/options/${twice}/id`, 'unique_ids')
    if (content.recommendedId !== undefined && !offers(content, content.recommendedId))
      return breach('/content/recommendedId', 'known_option')
    return undefined
  },
  title: (content) => content.question?.trim().slice(0, TITLE_MAX),
  checkAnswer(content, payload, base) {
    const extra = Object.keys(payload).find((key) => key !== 'optionId')
    if (extra !== undefined) return breach(`${base}/${pointerKey(extra)}`, 'unknown_field')
    if (!('optionId' in payload)) return breach(`${base}/optionId`, 'required')
    return offers(content, payload['optionId']) ? undefined : breach(`${base}/optionId`, 'known_option')
  },
  fitsSchema: (content, schema) => answerKey(content, schema) !== undefined,
  frame(content, schema) {
    const key = answerKey(content, schema)
    if (!key) return undefined
    const { question, recommendedId } = content
    const options = content.options.map(({ id, label, description }) => ({
      id,
      label,
      ...(description !== undefined && { description })
    }))
    return {
      question: { id: key, ...(question !== undefined && { text: question }), options },
      ...(recommendedId !== undefined && { recommendedId })
    }
  },
  answer(content, selection, schema) {
    const key = answerKey(content, schema)
    if (!key || !isRecord(selection) || !offers(content, selection['optionId'])) return undefined
    return { [key]: selection['optionId'] }
  }
}
