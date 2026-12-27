import { ref } from 'vue'
import type { Session } from '../../../shared/session'
import { useMessages } from './use-i18n'
import { NOTICE_TTL, useNoticesStore } from '../stores/notices'
import { useSessionsStore } from '../stores/sessions'

/**
 * Archivieren oder Wiederherstellen einer Agenten-Session; ein Fehler kommt als
 * Meldung im Fenster. „Beendet“, „Archiviert“ und das ⋯ der Kopfzeile rufen
 * dasselbe (native-agent-sessions/81).
 */
export function useNativeArchive() {
  const sessions = useSessionsStore()
  const notices = useNoticesStore()
  const t = useMessages()
  const pending = ref(false)
  const report = (text: string) => notices.show({ kind: 'window', tone: 'error', text, ttl: NOTICE_TTL.window })

  async function toggle(session: Pick<Session, 'id' | 'archived'>): Promise<void> {
    if (pending.value) return
    pending.value = true
    try {
      const result = await (session.archived ? sessions.unarchive(session.id) : sessions.archive(session.id))
      if (!result.ok) report(result.failure.message)
    } catch {
      report(t.value.nativeChat.nativeManagement.failed)
    } finally {
      pending.value = false
    }
  }
  return { pending, toggle }
}
