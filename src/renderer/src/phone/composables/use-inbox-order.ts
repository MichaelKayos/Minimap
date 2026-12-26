/** Schickt der Inbox einen Auftrag. Bleibt offen, ob er ankam, trägt derselbe beim nächsten Mal dieselbe Kennung. */
import { ref } from 'vue'
import type { InboxMove } from '../../../../shared/inbox-view'
import { actInInbox } from '../api/inbox'
import { useConnection } from './use-connection'

export function useInboxOrder() {
  const { send } = useConnection()
  /** Einer ist unterwegs. */
  const acting = ref(false)
  let open: { text: string; request: string } | undefined

  /** `project` nur für eine neue Unterhaltung. */
  async function act(move: InboxMove, project?: string): ReturnType<typeof actInInbox> {
    const text = JSON.stringify([project, move])
    if (open?.text !== text) open = { text, request: crypto.randomUUID() }
    acting.value = true
    const done = await actInInbox(send, { request: open.request, ...(project && { project }), move })
    acting.value = false
    if (done.reason !== 'uncertain') open = undefined
    return done
  }
  return { act, acting }
}
