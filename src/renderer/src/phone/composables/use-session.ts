/** Eine geöffnete Session: ihr Stand, und was dieses Handy an sie schickt. Lebt so lange wie ihre Ansicht. */
import { ref, shallowRef } from 'vue'
import type { RemoteAction, RemoteRequest, RemoteView } from '../../../../shared/remote'
import { readSession, sendAction, sendPrompt, type Delivery } from '../api/sessions'
import { useConnection } from './use-connection'
import { useHistory } from './use-history'
import { useLive } from './use-live'
import { useNotifications } from './use-notifications'

export type TerminalKey = Extract<RemoteAction, { decision: 'key' }>['key']

/** `following`: Der Leser steht am Ende des Verlaufs. */
export function useSession(id: string, gone: () => void, following: () => boolean) {
  const { send } = useConnection()
  const { report } = useNotifications()
  const view = shallowRef<RemoteView>()
  const { history, loading, receive, loadEarlier } = useHistory(id, following)
  /** Ein Auftrag ist unterwegs; bis der neue Stand da ist, geht kein zweiter. */
  const busy = ref(false)
  /** Warum der letzte Auftrag nicht sicher ankam. */
  const refused = ref<Exclude<Delivery, 'done'>>()

  const { refresh } = useLive(id, async () => {
    const read = await readSession(send, id)
    if ('reason' in read) {
      if (read.reason === 'gone') gone()
      return
    }
    if (read.history) await receive(read.history)
    view.value = read
    report([id], read.status === 'needs-you' ? [id] : [])
  })

  /** `shown`: der Stand, auf den sich der Auftrag bezieht, wenn er schon vor dem Absenden feststand. */
  async function deliver(
    order: (target: { id: string; sequence: number }) => Promise<Delivery>,
    shown = view.value?.sequence
  ): Promise<boolean> {
    if (busy.value || shown === undefined) return false
    busy.value = true
    refused.value = undefined
    const result = await order({ id, sequence: shown })
    if (result !== 'done') refused.value = result
    await refresh()
    busy.value = false
    return result === 'done'
  }

  const binding = ({ runId, requestId, actionId }: RemoteRequest) => ({ runId, requestId, actionId })
  return {
    view,
    history,
    loading,
    loadEarlier,
    busy,
    refused,
    prompt: (text: string) => deliver((target) => sendPrompt(send, target, text)),
    decide: (request: RemoteRequest, decision: 'approve' | 'deny') =>
      deliver((target) => sendAction(send, { ...target, ...binding(request), decision })),
    reply: (request: RemoteRequest, text: string) =>
      deliver((target) => sendAction(send, { ...target, ...binding(request), decision: 'reply', text })),
    interrupt: (runId: string) => deliver((target) => sendAction(send, { ...target, decision: 'interrupt', runId })),
    press: (key: TerminalKey, sequence: number) =>
      deliver((target) => sendAction(send, { ...target, decision: 'key', key }), sequence),
    type: (text: string) => deliver((target) => sendAction(send, { ...target, decision: 'type', text }))
  }
}
