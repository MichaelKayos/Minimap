import { defineStore } from 'pinia'
import type { SessionId } from '../../../shared/brands'
import type { Destination, HandoffRequest, HandoffDraft } from '../../../shared/sessions/native-handoff'
import { api } from '../app/api'
import { useSessionPanesStore } from './session-panes'
import { useShellsStore } from './shells'
import { useNativeChatStore } from './native-chat'
import { MAX_PROMPT } from '../../../shared/contract/values'
import { useWorkContextSessionsStore } from './work-context-sessions'

type Confirmed = NonNullable<HandoffRequest['workContext']>

export const useNativeHandoffStore = defineStore('native-handoff', () => {
  const sessionPanes = useSessionPanesStore()
  const shells = useShellsStore()
  const chat = useNativeChatStore()
  const contexts = useWorkContextSessionsStore()
  async function openChat(id: SessionId, resume = false) {
    const row = (await api.native.overview()).sessions.find((item) => item.id === id)
    if (!row) return false
    if (resume) {
      const result = await api.native.resume(id)
      if ('reason' in result) return false
    }
    await sessionPanes.openSession(row)
    return true
  }
  async function open(link: Destination) {
    if (link.kind === 'native') return openChat(link.sessionId)
    if (link.sessionId.startsWith('agent-')) {
      const active = shells.byId(link.sessionId)
      if (active) return active.agent === link.providerId && active.folder === link.cwd && shells.show(link.sessionId)
      const shell = (await api.shell.kept()).find((item) => item.shellId === link.sessionId)
      if (!shell?.agent || shell.agent !== link.providerId || shell.folder !== link.cwd) return false
      return shells.attachAgent({ shellId: link.sessionId, agent: shell.agent, folder: link.cwd }, link.name)
    }
    const row = (await api.sessions.list()).sessions.find((item) => item.id === link.sessionId)
    if (!row) return false
    await sessionPanes.openSession(row)
    return true
  }
  async function back(link: Destination, text: string) {
    if (!text.trim()) return openChat(link.sessionId)
    const draft = chat.draftFor(link.sessionId)
    const message = [draft.text, text].filter(Boolean).join('\n\n')
    if (message.length > MAX_PROMPT) return false
    if (!(await openChat(link.sessionId))) return false
    draft.text = message
    return true
  }
  /**
   * Bereitet im neuen Chat genau die geprüfte Fassung als Anhang vor (Ticket 59). Instanz und Konto
   * bestimmt der Hauptprozess aus dessen Bindung; Freigaben der Quelle gehen nicht mit, und
   * übermittelt wird erst mit dem ersten ausdrücklich gesendeten Auftrag.
   */
  async function carry(session: SessionId, { id, revision, digest }: Confirmed) {
    const reply = await api.workContexts
      .attachSession({ contextId: id, session, origin: true, attached: { revision, digest } })
      .catch(() => undefined)
    await contexts.load()
    return !!reply && 'value' in reply
  }
  return {
    open,
    carry,
    openChat,
    back,
    remember: (input: HandoffDraft) => api.native.saveTransfer(input),
    send: (input: HandoffRequest) => api.native.transfer(input)
  }
})
