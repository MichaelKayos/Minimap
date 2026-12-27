/**
 * Kurztyp `scope`: Auftragsrahmen (agent-driven-interactions/43, specs/mcp/README.md „Auftrag klären“). Eingabe
 * `subject`; Ergebnis `include`, `exclude` und `acceptance` als Text. Auftrag und Abnahme sind nach dem Trimmen
 * Pflicht, `exclude` darf leer sein und steht trotzdem in der Antwort, damit die Grenzen sichtbar bleiben. Das
 * Ergebnis ist nur Text: Es erteilt keine Datei- oder Ausführungsrechte und startet nichts.
 *
 * Im App-Rahmen ist scope ein Compose-Baum aus drei Text-Blättern mit den Feldnamen der Antwort als IDs; Entwurf,
 * Checkpoint, Senden und Vorschau laufen über die Werte aus Ticket 11. Die Beschriftungen im Baum sind nur IDs;
 * Wörter kommen erst in der Oberfläche dazu (`ScopeBlock.vue`).
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { filledText } from '../ids'
import { breach } from '../reasons'
import { answerPathProblem, composePayloadOf, type ComposeNode } from './compose-tree'
import type { QuickType } from './quick-type'

const scopeContent = v.strictObject({ type: v.literal('scope'), subject: filledText(2_000) })

type ScopeContent = v.InferOutput<typeof scopeContent>

/** Die Blatt-IDs des Baums in der Reihenfolge im Baustein, zugleich die Felder der Antwort. */
export const SCOPE_FIELDS = ['include', 'exclude', 'acceptance'] as const
export type ScopeField = (typeof SCOPE_FIELDS)[number]

/** Der Baum, den der Baustein zeigt: drei Texte, nur `exclude` darf leer bleiben. */
const SCOPE_TREE: ComposeNode[] = SCOPE_FIELDS.map((id) => ({
  kind: 'text',
  id,
  label: id,
  ...(id === 'exclude' && { optional: true })
}))

/** Die Antwort zu einem Entwurf, getrimmt und mit `exclude` auch ohne Text; `undefined`, solange Pflicht fehlt. */
export function scopePayloadOf(nodes: readonly ComposeNode[], values: unknown): Record<ScopeField, string> | undefined {
  const payload = composePayloadOf(nodes, values)
  if (!payload) return undefined
  const text = (field: ScopeField) => String(payload[field] ?? '').trim()
  return { include: text('include'), exclude: text('exclude'), acceptance: text('acceptance') }
}

export const scopeType: QuickType<'scope', ScopeContent> = {
  type: 'scope',
  content: scopeContent,
  rules: () => undefined,
  title: (content) => content.subject.trim().slice(0, 200),
  checkAnswer(_content, payload, base) {
    const problem = answerPathProblem(SCOPE_TREE, payload, base)
    return problem && breach(problem.path, problem.rule)
  },
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'values', text: content.subject, options: [] }, compose: SCOPE_TREE }),
  answer: (_content, selection) => (isRecord(selection) ? scopePayloadOf(SCOPE_TREE, selection['values']) : undefined)
}
