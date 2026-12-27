/**
 * Kurztyp `handoff` (agent-driven-interactions/45, specs/mcp/README.md „Übergabe vorbereiten“): Der Agent nennt
 * den Betreff; der Nutzer beschreibt Ergebnis, offene Punkte, nächsten Schritt und wer weitermacht. Die Antwort ist
 * `result`, `open`, `next` und `owner`; nur `open` darf leer sein. Der Name in `owner` ist nur Text: Er gibt niemandem
 * etwas frei und nichts wird an ihn gesendet. Den bestätigten Entwurf erhält allein der anfragende Agent als
 * Antwort auf seine Frage; zugestellt an andere wird über die Agent Inbox (Ticket 21), nicht hier.
 *
 * Nicht dasselbe wie die Übergabe im nativen Chat (native-agent-sessions/52, `NativeHandoff*`).
 */
import * as v from 'valibot'
import { filledText } from '../ids'
import { fieldType, lineField, notesField } from './field-type'

const handoffContent = v.strictObject({ type: v.literal('handoff'), subject: filledText(2_000) })

type HandoffContent = v.InferOutput<typeof handoffContent>

export const handoffType = fieldType<'handoff', HandoffContent>({
  type: 'handoff',
  content: handoffContent,
  rules: () => undefined,
  subject: (content) => content.subject,
  fields: () => [notesField('result'), notesField('open', true), notesField('next'), lineField('owner')]
})
