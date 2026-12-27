import { mailTurnId, type MailJob } from '../../../shared/sessions/native-mail'
import type { NativeRow } from './native-timeline'

// Das Journal zeigt Nachricht und vollständige Antwort bereits. Werkzeuge,
// Freigaben, laufende Ausgaben und längere Originalantworten bleiben im Verlauf.
export function mailTranscript(rows: NativeRow[], jobs?: MailJob[]) {
  if (!jobs?.length) return rows
  const receipts = new Map<string, boolean>()
  for (const job of jobs) {
    for (const part of [...job.voices, ...job.summaries])
      receipts.set('u' + mailTurnId(part), part.status === 'answered' && !part.partial)
  }
  let represented = false
  return rows.filter((row) => {
    if (row.kind === 'user') {
      represented = receipts.get(row.id) === true
      return !receipts.has(row.id)
    }
    return !represented || row.kind !== 'assistant'
  })
}
