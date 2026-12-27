/**
 * Kurztyp `sources` (agent-driven-interactions/45, specs/mcp/README.md „Belege wählen“): Der Agent bietet Quellen
 * mit ID, Anzeigename und optionaler Beschreibung an; der Nutzer wählt mindestens eine. Die Antwort ist nur
 * `sourceIds`, die gewählten IDs je einmal: keine Pfade, keine Inhalte, keine Namen. Eine Quelle ist hier nur ein
 * Name; die Auswahl gewährt keinen Dateizugriff (Dateikopien bleiben bei Ticket 19).
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'
import { breach } from '../reasons'
import { firstRepeat } from './choice'
import { FIELD_LIMITS } from './compose-fields'
import { fieldType } from './field-type'

const sourcesContent = v.strictObject({
  type: v.literal('sources'),
  options: v.pipe(
    v.array(v.strictObject({ id: localIdSchema, label: filledText(200), detail: v.optional(filledText(2_000)) })),
    v.minLength(1),
    v.maxLength(FIELD_LIMITS.options)
  )
})

type SourcesContent = v.InferOutput<typeof sourcesContent>

export const sourcesType = fieldType<'sources', SourcesContent>({
  type: 'sources',
  content: sourcesContent,
  rules(content) {
    const twice = firstRepeat(content.options.map((option) => option.id))
    return twice === undefined ? undefined : breach(`/content/options/${twice}/id`, 'unique_ids')
  },
  subject: () => undefined,
  fields: (content) => [
    {
      kind: 'many',
      id: 'sourceIds',
      label: 'sourceIds',
      options: content.options.map(({ id, label, detail }) => ({
        id,
        label,
        ...(detail !== undefined && { description: detail })
      }))
    }
  ]
})
