/**
 * Was ein Ereignis im Verlauf einer nativen Session als Hinweis sagt (aus
 * NativeActivity.vue gezogen, infrastructure/27): die Frage, die Entscheidung dazu,
 * eine unbekannte Nachricht, den Verlust der Verbindung, den Fehler mit dem Rat
 * des Anbieters und das Ende eines Laufs (mit Fehlern unterwegs oder wieder gefangen).
 */
import type { Messages } from '../../../shared/i18n'
import type { NativeEvent } from '../../../shared/sessions/native-session'
import { failureHint } from './provider-diagnostics'

/** Die Entscheidung auf eine Frage, als Wort aus `nativeOptions`. */
const decision = { approve: 'accepted', deny: 'rejected', reply: 'answered', unknown: 'resolved' } as const

/** Das Wort für das Ende eines Laufs; andere Ereignisse haben keins. */
function resultNotice(kind: NativeEvent['kind'], words: Messages['nativeChat']): string {
  const { completed, interrupted, failed, closed } = words
  const labels: Partial<Record<NativeEvent['kind'], string>> = { completed, interrupted, failed, closed }
  return labels[kind] ?? ''
}

export function activityNotice(
  event: NativeEvent,
  messages: Messages,
  context: { provider?: string | undefined; hadFailure?: boolean | undefined; recovered?: boolean | undefined }
): string {
  const words = messages.nativeChat
  if (event.kind === 'requested') return event.request.subject
  if (event.kind === 'resolved') return messages.nativeOptions[decision[event.decision]]
  if (event.kind === 'unknown-message') return words.unknown
  if (event.kind === 'connection-lost') return words.lost
  if (event.kind === 'compacted') return messages.nativeCompaction.notices[event.outcome]
  if (event.kind === 'failed')
    return failureHint(messages, context.provider, event.reason) ?? resultNotice(event.kind, words)
  if (event.kind === 'completed' && context.hadFailure) return words.completedWithErrors
  if (event.kind === 'completed' && context.recovered) return messages.nativeExecution.recovered
  return resultNotice(event.kind, words)
}
