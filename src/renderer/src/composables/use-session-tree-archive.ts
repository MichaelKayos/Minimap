import { ref } from 'vue'
import type { Session } from '../../../shared/session'
import { readableError } from '../errors/readable-error'
import { reportError } from '../errors/report-error'
import { useNoticesStore } from '../stores/notices'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import { useMessages } from './use-i18n'

/**
 * Archivieren aus dem Session-Baum (SessionTree.vue): eine Session aus ihrem
 * Menü oder „Alle archivieren“ auf „n beendet“. Solange es läuft, zeigt die
 * Zeile Kreis und „wird archiviert …“ (wie beim Fortsetzen „wird fortgesetzt …“);
 * was nicht ging, sagt ein Hinweis.
 */
export function useSessionTreeArchive() {
  const store = useSessionsStore()
  const notices = useNoticesStore()
  const terminals = useTerminalsStore()
  const t = useMessages()

  /** Sessions, die gerade archiviert werden: Ihre Zeile zeigt Kreis und „wird archiviert …“. */
  const archivingIds = ref(new Set<Session['id']>())
  /** „n beendet“, deren Sessions gerade archiviert werden: Ihr Eintrag ist so lange gesperrt. */
  const archivingFolds = ref(new Set<string>())

  /** Was an der Session gerade läuft (archivieren, fortsetzen), als Wort; `undefined`, solange nichts läuft. */
  function sessionBusyWord(id: Session['id']): string | undefined {
    if (archivingIds.value.has(id)) return t.value.sidebar.archiving
    return terminals.resuming.has(id) ? t.value.sidebar.resuming : undefined
  }

  /** Archiviert eine Session; gibt den Grund zurück, wenn es nicht ging. */
  async function archiveOne(sessionId: Session['id']): Promise<string | undefined> {
    archivingIds.value = new Set([...archivingIds.value, sessionId])
    try {
      const result = await store.archive(sessionId)
      return result.ok ? undefined : result.failure.message
    } catch (error) {
      reportError('Session archivieren', error)
      return readableError(error).text
    } finally {
      archivingIds.value = new Set([...archivingIds.value].filter((one) => one !== sessionId))
    }
  }

  async function archive(session: Session, title: string): Promise<void> {
    const reason = await archiveOne(session.id)
    if (reason) notices.showNotice(t.value.sidebar.archiveFailed(reason), title)
  }

  /** „Alle archivieren“ auf „n beendet“: eine nach der anderen, am Ende höchstens ein Hinweis. */
  async function archiveAll(key: string, sessions: readonly Session[]): Promise<void> {
    archivingFolds.value = new Set([...archivingFolds.value, key])
    const reasons: string[] = []
    try {
      for (const session of sessions) {
        const reason = await archiveOne(session.id)
        if (reason) reasons.push(reason)
      }
    } finally {
      archivingFolds.value = new Set([...archivingFolds.value].filter((one) => one !== key))
    }
    const [reason] = reasons
    if (!reason) return
    const words = t.value.sidebar
    notices.showNotice(
      sessions.length === 1
        ? words.archiveFailed(reason)
        : words.archiveSomeFailed(reasons.length, sessions.length, reason)
    )
  }

  return { archivingFolds, sessionBusyWord, archive, archiveAll }
}
