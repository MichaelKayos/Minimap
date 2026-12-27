import { ref } from 'vue'
import type { Session } from '../../../shared/session'
import { nativeEnd, nativeEndFailure, nativeEndQuestion } from '../sessions/native-end'
import { useDialogsStore } from '../stores/dialogs'
import { NOTICE_TTL, useNoticesStore } from '../stores/notices'
import { useSessionsStore } from '../stores/sessions'

/**
 * Beenden oder Verlauf lokal löschen einer Agenten-Session, mit Rückfrage; ein
 * Fehler kommt als Meldung im Fenster. Kachel, „Beendet“ und die Kopfzeile mit
 * ihrem ⋯ rufen dasselbe (native-agent-sessions/80). Die Regeln: `native-end.ts`.
 */
export function useNativeEnd() {
  const sessions = useSessionsStore()
  const dialogs = useDialogsStore()
  const notices = useNoticesStore()
  const pending = ref(false)
  const report = (text: string) => notices.show({ kind: 'window', tone: 'error', text, ttl: NOTICE_TTL.window })

  async function submit(session: Pick<Session, 'id' | 'title' | 'status'>): Promise<void> {
    const { action, blocked } = nativeEnd(session.status)
    if (pending.value || blocked) return
    pending.value = true
    try {
      if (!(await dialogs.confirm(nativeEndQuestion(action, session.title)))) return
      const result = await sessions.manageNative(session.id, action)
      if ('reason' in result) report(nativeEndFailure(result.reason))
    } catch {
      report(nativeEndFailure(undefined))
    } finally {
      pending.value = false
    }
  }
  return { pending, submit }
}
