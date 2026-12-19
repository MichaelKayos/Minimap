import { useNativeQuickStartStore } from '../stores/native-quick-start'
import { useNewSessionStore } from '../stores/new-session'

/**
 * „Neue Session“ zu einem Arbeitsstand (M15, Ticket 58; D47): bei nativem Standard ein neuer Chat
 * im rechten Bereich mit dem Grundkontext als Anhang, sonst der bisherige Weg über den Startdialog.
 * Im Kopf des Editors wie im Reiter Sessions.
 */
export function useWorkContextStart(): (contextId: string) => Promise<void> {
  const native = useNativeQuickStartStore()
  const newSessions = useNewSessionStore()
  return async (contextId) => {
    if (!(await native.start({ contextId }))) void newSessions.startNewSession()
  }
}
