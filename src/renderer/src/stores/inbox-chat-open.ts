import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { useViewStore } from './view'

/** Ein Chat, den die Inbox zeigen soll, wahlweise an einer Nachricht. Jede Bitte ist ein neues Objekt. */
export interface ChatOpenRequest {
  threadId: string
  messageId?: string | undefined
}

/**
 * „Chat öffnen“ von außerhalb der Inbox (suche/03, für die Textsuche suche/08):
 * die Inbox-Seite, darin der Chat, auch archiviert, und wahlweise die Nachricht.
 * Die Inbox nimmt die Bitte an (`InboxView`), wählt den Chat und quittiert sie
 * mit `settle`. Den Filter stellt sie nur um, wenn er den Chat verbirgt.
 */
export const useInboxChatOpenStore = defineStore('inbox-chat-open', () => {
  const view = useViewStore()
  const request = shallowRef<ChatOpenRequest>()

  /** Öffnet die Inbox mit dem Chat; `false`, wenn die Ansicht blieb (etwa „Abbrechen“ bei einer Canvas). */
  async function openChat(threadId: string, messageId?: string): Promise<boolean> {
    const shown = await view.navigate({ type: 'page', kind: 'inbox' })
    if (shown) request.value = { threadId, ...(messageId !== undefined && { messageId }) }
    return shown
  }

  function settle(done: ChatOpenRequest): void {
    if (request.value === done) request.value = undefined
  }

  return { request, openChat, settle }
})
