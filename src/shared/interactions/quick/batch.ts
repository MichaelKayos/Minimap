/**
 * Kurztyp `batch`: Sammelreview (agent-driven-interactions/44, specs/mcp/README.md „Vorschläge prüfen“). Eingabe
 * `items` mit `id` und `label`; Ergebnis `decisions` mit je angebotener ID genau einmal `accept`, `defer` oder
 * `reject`, in der Reihenfolge des Agenten. Ein fehlender oder doppelter Eintrag verhindert den Versand. Die
 * Entscheidung ist eine Absicht: kein Eintrag schreibt Dateien oder gibt etwas frei; Review und Freigabe bleiben
 * bei ihren bestehenden Wegen.
 *
 * Im App-Rahmen ist batch ein Compose-Baum aus einem Blatt `decisions` (`compose-batch.ts`).
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { localIdSchema } from '../ids'
import { breach, inputBreach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import { BATCH_ACTIONS, BATCH_OPEN, batchActionsOf, batchItemsSchema } from './compose-batch'
import { composePayloadOf, leafOf, type ComposeNode, type ComposeValues } from './compose-tree'
import type { QuickType } from './quick-type'

const batchContent = v.strictObject({ type: v.literal('batch'), items: batchItemsSchema })

type BatchContent = v.InferOutput<typeof batchContent>

const batchAnswer = v.strictObject({
  decisions: v.array(v.strictObject({ id: localIdSchema, action: v.picklist(BATCH_ACTIONS) }))
})

type BatchAnswer = v.InferOutput<typeof batchAnswer>

/** Die Blatt-ID des Baums, zugleich das Feld der Antwort. */
export const BATCH_FIELD = 'decisions'

/** Der Baum, den der Baustein zeigt: ein Blatt mit allen Vorschlägen. */
const batchTreeOf = (content: Pick<BatchContent, 'items'>): ComposeNode[] => [
  { kind: 'batch', id: BATCH_FIELD, label: BATCH_FIELD, items: content.items }
]

/** Die Antwort zu einem Entwurf: je Vorschlag seine Entscheidung; `undefined`, solange einer offen ist. */
export function batchPayloadOf(nodes: readonly ComposeNode[], values: unknown): BatchAnswer | undefined {
  const payload = composePayloadOf(nodes, values)
  const leaf = leafOf(nodes, BATCH_FIELD)
  if (!payload || leaf?.kind !== 'batch') return undefined
  const actions = batchActionsOf(leaf, payload[BATCH_FIELD])
  const decisions = leaf.items.map(({ id }, index) => ({ id, action: actions[index] }))
  return decisions.every((entry): entry is BatchAnswer['decisions'][number] => entry.action !== BATCH_OPEN)
    ? { decisions }
    : undefined
}

/** Was eine Antwort falsch macht: Form, unbekannte oder doppelte ID, ein fehlender Vorschlag. */
function answerProblem(content: BatchContent, payload: unknown, base: string): Refusal<'invalid_input'> | undefined {
  const read = v.safeParse(batchAnswer, payload)
  if (!read.success) return inputBreach(read.issues, base)
  const seen = new Set<string>()
  for (const [index, { id }] of read.output.decisions.entries()) {
    if (!content.items.some((item) => item.id === id)) return breach(`${base}/decisions/${index}/id`, 'known_option')
    if (seen.has(id)) return breach(`${base}/decisions/${index}/id`, 'unique_ids')
    seen.add(id)
  }
  return seen.size < content.items.length ? breach(`${base}/decisions`, 'too_few') : undefined
}

export const batchType: QuickType<'batch', BatchContent> = {
  type: 'batch',
  content: batchContent,
  rules(content) {
    const twice = firstRepeat(content.items.map((item) => item.id))
    return twice === undefined ? undefined : breach(`/content/items/${twice}/id`, 'unique_ids')
  },
  title: () => undefined,
  checkAnswer: answerProblem,
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'values', options: [] }, compose: batchTreeOf(content) }),
  answer: (content, selection) =>
    isRecord(selection) ? batchPayloadOf(batchTreeOf(content), selection['values']) : undefined,
  valuesOf(content, payload): ComposeValues | undefined {
    const read = v.safeParse(batchAnswer, payload)
    if (!read.success || answerProblem(content, payload, '')) return undefined
    const actionOf = (id: string) => read.output.decisions.find((entry) => entry.id === id)?.action ?? BATCH_OPEN
    return { [BATCH_FIELD]: content.items.map((item) => actionOf(item.id)) }
  }
}
