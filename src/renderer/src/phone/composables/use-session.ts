/** Eine geöffnete Session: ihr Stand, und was dieses Handy an sie schickt. Lebt so lange wie ihre Ansicht. */
import { ref, shallowRef } from 'vue'
import type { RemoteAction, RemoteRequest, RemoteView } from '../../../../shared/remote'
import { readSession, sendAction, sendPrompt, type Attached, type Delivery, type Message } from '../api/sessions'
import { useConnection } from './use-connection'
import { useHistory } from './use-history'
import { useLive } from './use-live'
import { useNotifications } from './use-notifications'
import { useSeen } from './use-seen'

export type TerminalKey = Extract<RemoteAction, { decision: 'key' }>['key']

/** `following`: Der Leser steht am Ende des Verlaufs. */
export function useSession(id: string, gone: () => void, following: () => boolean) {
  const { send } = useConnection()
  const { report } = useNotifications()
  const { last, keep } = useSeen(id)
  /** Anfangs, was hier zuletzt stand; bis der Rechner antwortet, lässt sich darauf nichts tun (`fresh`). */
  const view = shallowRef<RemoteView | undefined>(last?.view)
  const fresh = ref(false)
  /** Der Rechner antwortete, aber nicht mit einem Stand. */
  const failed = ref(false)
  const { history, loading, receive, loadEarlier } = useHistory(id, following, last?.history)
  /** Ein Auftrag ist unterwegs; bis der neue Stand da ist, geht kein zweiter. */
  const busy = ref(false)
  /** Warum der letzte Auftrag nicht sicher ankam. */
  const refused = ref<Exclude<Delivery, 'done'>>()
  /** Hier wurde gerade eine Anfrage beantwortet; mit der nächsten Nachricht ist das vorbei. */
  const decided = ref(false)
  /** Der Auftrag, der gerade unterwegs ist: Er steht sofort im Verlauf. */
  const sending = ref<string>()
  /** So viele Bilder gehen mit ihm. */
  const carried = shallowRef<Attached>({ images: [], files: [] })
  /** Er liegt im Archiv; dass es ihn hier dann nicht mehr gibt, ist kein Verlust. */
  let archived = false

  const { refresh } = useLive(id, async () => {
    const read = await readSession(send, id)
    failed.value = 'reason' in read && read.reason === 'failed'
    if ('reason' in read) {
      if (read.reason === 'gone' && !archived) gone()
      return
    }
    if (read.history) await receive(read.history)
    view.value = read
    fresh.value = true
    keep({ view: read, history: history.value })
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

  /** Eine Nachricht, von der offen ist, ob sie ankam: Unverändert noch einmal geschickt, kommt sie nicht doppelt an. */
  let open: Message | undefined
  function messageOf(text: string, { images, files }: Attached): Message {
    const now = [...images, ...files]
    const before = open && [...open.images, ...open.files]
    const same = before?.length === now.length && before.every((item, index) => item === now[index])
    if (open?.text === text && same) return open
    return { request: crypto.randomUUID(), text, images: [...images], files: [...files] }
  }

  async function prompt(text: string, attached: Attached = { images: [], files: [] }): Promise<boolean> {
    if (busy.value) return false
    decided.value = false
    sending.value = text
    carried.value = attached
    const message = messageOf(text, attached)
    const sent = await deliver((target) => sendPrompt(send, target, message))
    open = !sent && refused.value === 'unconfirmed' ? message : undefined
    sending.value = undefined
    return sent
  }

  async function answer(order: (target: { id: string; sequence: number }) => Promise<Delivery>): Promise<boolean> {
    return deliver(async (target) => {
      const result = await order(target)
      // Vor dem neuen Stand: Fehlt die Anfrage darin schon, bleibt sie trotzdem kurz stehen (`useAsked`).
      decided.value ||= result === 'done'
      return result
    })
  }

  const binding = ({ runId, requestId, actionId }: RemoteRequest) => ({ runId, requestId, actionId })
  /** Legt den Chat mit seinen Zweigen ins Archiv; `true`, sobald es geschah. */
  async function archive(): Promise<boolean> {
    if (busy.value || !view.value) return false
    busy.value = true
    refused.value = undefined
    const result = await sendAction(send, { id, sequence: view.value.sequence, decision: 'archive' })
    archived = result === 'done'
    if (result !== 'done') refused.value = result
    busy.value = false
    return archived
  }

  return {
    view,
    fresh,
    failed,
    refresh,
    archive,
    history,
    loading,
    loadEarlier,
    busy,
    refused,
    sending,
    carried,
    decided,
    prompt,
    decide: (request: RemoteRequest, decision: 'approve' | 'approve-session' | 'deny') =>
      answer((target) => sendAction(send, { ...target, ...binding(request), decision })),
    reply: (request: RemoteRequest, text: string) =>
      answer((target) => sendAction(send, { ...target, ...binding(request), decision: 'reply', text })),
    allowAll: (on: boolean) => answer((target) => sendAction(send, { ...target, decision: 'allow-all', on })),
    withdraw: (message: string) => deliver((target) => sendAction(send, { ...target, decision: 'withdraw', message })),
    goOn: () => deliver((target) => sendAction(send, { ...target, decision: 'go-on' })),
    interrupt: (runId: string) => deliver((target) => sendAction(send, { ...target, decision: 'interrupt', runId })),
    press: (key: TerminalKey, sequence: number) =>
      deliver((target) => sendAction(send, { ...target, decision: 'key', key }), sequence),
    type: (text: string) => deliver((target) => sendAction(send, { ...target, decision: 'type', text }))
  }
}
