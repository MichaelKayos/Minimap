import type { SessionStatus } from '../../../shared/session'
import { m } from '../composables/use-i18n'

/** Was Beenden bei einer Agenten-Session tut: beenden oder, schon beendet, den Verlauf lokal löschen. */
type NativeEndAction = 'close' | 'deleteHistory'

/**
 * Beenden einer Agenten-Session (Kachel, „Beendet“, Kopfzeile und ⋯ des Feldes,
 * native-agent-sessions/80). Gesperrt, solange sie nicht frei ist; eine beendete
 * bietet stattdessen „Verlauf lokal löschen“, das nie gesperrt ist.
 */
export function nativeEnd(status: SessionStatus | undefined): { action: NativeEndAction; blocked: boolean } {
  if (status === 'ended') return { action: 'deleteHistory', blocked: false }
  return { action: 'close', blocked: status !== 'free' }
}

/** Die Beschriftung des ■: Beenden oder, gesperrt, der Grund. */
export function nativeEndLabel(status: SessionStatus | undefined): string {
  const words = m().nativeChat.nativeManagement
  return nativeEnd(status).blocked ? words.interruptFirst : words.close
}

/** Die Rückfrage vor dem Beenden oder Löschen, mit dem Titel der Session. */
export function nativeEndQuestion(action: NativeEndAction, title: string | undefined) {
  const words = m().nativeChat.nativeManagement
  const text = words[action]
  const hint = action === 'close' ? words.closeHint : words.deleteHistoryHint
  return { title: text, body: [title, hint].filter(Boolean).join('\n'), action: text, destructive: true }
}

/** Die Meldung, wenn der Hauptprozess abweist: `busy` sagt, was gerade läuft. */
export function nativeEndFailure(reason: string | undefined): string {
  const words = m().nativeChat.nativeManagement
  return reason === 'busy' ? words.busy : words.failed
}
