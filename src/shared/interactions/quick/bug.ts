/**
 * Kurztyp `bug` (agent-driven-interactions/45, specs/mcp/README.md „Fehler eingrenzen“): Der Agent nennt den
 * Betreff und die Plattformen; der Nutzer wählt eine Plattform und beschreibt Schritte, Erwartung und Ergebnis.
 * Die Antwort ist `platformId`, `steps`, `expected` und `actual`, jeder Text nicht leer und unverändert (mehrzeilig,
 * nicht getrimmt). Befehle und HTML darin bleiben Text: Minimap zeigt sie nur an und führt nichts aus.
 *
 * Die Plattformen haben die Grenzen des Kurzformats (1 bis 50); der Baustein zeigt sie als Einzelwahl `single`
 * (`compose-fields.ts`), denn das Blatt `choice` verlangt 2 bis 20 Optionen.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'
import { breach } from '../reasons'
import { firstRepeat } from './choice'
import { FIELD_LIMITS } from './compose-fields'
import { fieldType, notesField } from './field-type'

const bugContent = v.strictObject({
  type: v.literal('bug'),
  subject: filledText(2_000),
  platforms: v.pipe(
    v.array(v.strictObject({ id: localIdSchema, label: filledText(200) })),
    v.minLength(1),
    v.maxLength(FIELD_LIMITS.options)
  )
})

type BugContent = v.InferOutput<typeof bugContent>

export const bugType = fieldType<'bug', BugContent>({
  type: 'bug',
  content: bugContent,
  rules(content) {
    const twice = firstRepeat(content.platforms.map((platform) => platform.id))
    return twice === undefined ? undefined : breach(`/content/platforms/${twice}/id`, 'unique_ids')
  },
  subject: (content) => content.subject,
  fields: (content) => [
    {
      kind: 'single',
      id: 'platformId',
      label: 'platformId',
      options: content.platforms.map(({ id, label }) => ({ id, label }))
    },
    notesField('steps'),
    notesField('expected'),
    notesField('actual')
  ]
})
