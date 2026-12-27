/**
 * Der Text einer Auftragsdatei, `.minimap/studio/handoffs/ho-<id>.md`
 * (design-studio/18, Spike 07 §1, §2): Frontmatter mit YAML wie die
 * Rückmeldungen, gelesen mit Valibot, der Text darunter mit `readHandoffBody`.
 * Die App liest sie nur; nach dem Anlegen schreibt allein der Agent hinein (S8).
 * Eine neuere Fassung liest sich wie Fassung 1, soweit die Felder passen.
 * Ein „Übernehmen“-Auftrag (design-systems/09) hat `items: []`.
 */
import * as v from 'valibot'
import type { Refused } from '../../shared/file-problem'
import { readHandoffBody, type HandoffBody, type HandoffBodyWords } from '../../shared/studio/handoff-result'
import { handoffIdSchema, noteIdSchema } from '../../shared/studio/handoff-schema'
import { MAX_HANDOFF_ITEMS } from '../../shared/studio/handoff'
import { hasConflictMarkers, STUDIO_SCHEMA_VERSION, type StudioFileReason } from '../../shared/studio/prototype-file'
import { headOf } from './note-file'

const fileSchema = v.looseObject({
  schema_version: v.pipe(v.number(), v.integer(), v.minValue(STUDIO_SCHEMA_VERSION)),
  id: handoffIdSchema,
  items: v.pipe(
    v.array(v.looseObject({ note: noteIdSchema, revision: v.pipe(v.number(), v.integer(), v.minValue(1)) })),
    v.maxLength(MAX_HANDOFF_ITEMS)
  )
})

type HandoffRead = { kind: 'ok'; id: string; notes: string[]; body: HandoffBody } | Refused<StudioFileReason>

/**
 * Liest einen Auftrag. Ein halber Text mitten im Speichern liest sich als
 * `invalid-format` oder `invalid-fields`: Der Aufrufer liest dann noch einmal.
 */
export function readHandoffText(source: string, words: readonly HandoffBodyWords[]): HandoffRead {
  if (hasConflictMarkers(source)) return { reason: 'conflicted' }
  const head = headOf(source)
  if (!head) return { reason: 'invalid-format' }
  const parsed = v.safeParse(fileSchema, { schema_version: STUDIO_SCHEMA_VERSION, ...head.data })
  if (!parsed.success) return { reason: 'invalid-fields' }
  const notes = parsed.output.items.map(({ note }) => note)
  return { kind: 'ok', id: parsed.output.id, notes, body: readHandoffBody(head.body, words, notes) }
}
