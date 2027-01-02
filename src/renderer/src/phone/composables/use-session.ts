/** Eine geöffnete Session: ihr Stand, und was dieses Handy an sie schickt. Lebt so lange wie ihre Ansicht. */
import { computed, ref, shallowRef } from 'vue'
import type { RemoteAction, RemoteLapsed, RemoteRequest, RemoteView } from '../../../../shared/remote'
import type { LinkRef } from '../../../../shared/sessions/chat-links'
import { mentionKey, type RemoteMentionRef } from '../../../../shared/remote/mentions'
import {
  nothingAttached,
  readSession,
  sendAction,
  sendAnswer,
  sendPrompt,
  type Attached,
  type Delivery,
  type Message
} from '../api/sessions'
import type { Given } from '../chat/ask-words'
import { requestKeyOf, useAnswers } from './use-answers'
import { useConnection } from './use-connection'
import { useHistory } from './use-history'
import { useLive } from './use-live'
import { useNews } from './use-news'
import { useNotifications } from './use-notifications'
import { useOpenProjects } from './use-projects'
import { useSeen } from './use-seen'
import { useSureGone } from './use-sure-gone'

export type TerminalKey = Extract<RemoteAction, { decision: 'key' }>['key']

/** `following`: Der Leser steht am Ende des Verlaufs. */
export function useSession(id: string, gone: () => void, following: () => boolean) {
  const { send } = useConnection()
  const { report } = useNotifications()
  const { last, keep, forget, open, leaveOpen } = useSeen(id)
  /** Anfangs, was hier zuletzt stand; bis der Rechner antwortet, lässt sich darauf nichts tun (`fresh`). */
  const view = shallowRef<RemoteView | undefined>(last?.view)
  const fresh = ref(false)
  /** Der Rechner antwortete, aber nicht mit einem Stand. */
  const failed = ref(false)
  const { history, loading, receive, loadEarlier } = useHistory(id, following, last?.history)
  const { news, swaps, reading } = useNews(() => history.value)
  /** Ein Auftrag ist unterwegs; bis der neue Stand da ist, geht kein zweiter. */
  const busy = ref(false)
  /** Warum der letzte Auftrag nicht sicher ankam. */
  const refused = ref<Exclude<Delivery, 'done'>>()
  const answers = useAnswers()
  /** Hier wurde gerade eine Anfrage beantwortet; mit der nächsten Nachricht ist das vorbei. */
  const decided = ref(false)
  /** Die eigene Nachricht: Sie steht sofort im Verlauf, bis der Rechner sie dort oder als wartend zeigt. */
  const underway = shallowRef<Message>()
  /** Sie ist am Rechner und geht nicht mehr verloren; ihr Agent startet (remote-control/358). */
  const received = ref(false)
  /** Das Senden läuft noch; so lange ist das Eingabefeld leer. */
  const handing = ref(false)
  /** Der Rechner hat sie angenommen; sein nächster Stand gilt. */
  let handed = false
  const recorded = (request: string): boolean => !!history.value?.arrived?.includes(request)
  const arrived = (request: string): boolean =>
    recorded(request) || !!view.value?.waiting?.messages.some(({ id: of }) => of === request)
  const sending = computed(() => (underway.value && !arrived(underway.value.request) ? underway.value : undefined))
  /**
   * Sie steht im Verlauf, aber die Antwort auf das Senden und damit der Beginn ihres Auftrags fehlt noch
   * (remote-control/217). Nimmt der Rechner sie nicht an, ist auch das vorbei.
   */
  const awaited = computed(() => !!underway.value && recorded(underway.value.request))
  /** Er liegt im Archiv; dass es ihn hier dann nicht mehr gibt, ist kein Verlust. */
  let archived = false

  const { missing, found } = useSureGone(
    () => {
      forget()
      gone()
    },
    () => refresh()
  )

  /** Zählt, wie oft der Rechner einen Stand nannte. */
  let readings = 0
  const { refresh } = useLive(id, async () => {
    const settles = handed
    const caughtUp = reading()
    const compare = answers.reading()
    const read = await readSession(send, id)
    failed.value = 'reason' in read && read.reason === 'failed'
    if ('reason' in read) {
      if (read.reason === 'gone' && !archived) missing()
      return
    }
    found()
    readings++
    if (read.history) await receive(read.history, caughtUp)
    view.value = read
    compare(read)
    if (settles) underway.value = undefined
    fresh.value = true
    keep({ view: read, history: history.value })
    const waits = read.status === 'needs-you' || read.questions?.some(({ state }) => state === 'open')
    report([id], waits ? [id] : [])
  })

  // Geht sein Projekt gerade auf, ist er danach ohne Zutun bedienbar.
  useOpenProjects()?.follow(refresh)

  /** Auf Wunsch noch einmal: So lange lädt es wieder. */
  function retry(): Promise<void> {
    failed.value = false
    return refresh()
  }

  /** Auch das Ältere steht beim Wiederkommen noch da, sonst passte die Leseposition nicht mehr. */
  async function earlier(): Promise<void> {
    await loadEarlier()
    if (view.value) keep({ view: view.value, history: history.value })
  }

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

  const parts = ({ images, files, mentions }: Attached) => [...images, ...files, ...mentions.map(mentionKey)]
  /** Unverändert noch einmal geschickt, kommt eine nicht doppelt an, solange offen ist, ob sie ankam. */
  function messageOf(text: string, attached: Attached): Message {
    const now = parts(attached)
    const earlier = open()
    const before = earlier && parts(earlier)
    const same = before?.length === now.length && before.every((item, index) => item === now[index])
    if (earlier?.text === text && same) return earlier
    return { request: crypto.randomUUID(), text, ...attached }
  }

  type Lost = (missing: readonly RemoteMentionRef[]) => void
  async function hand(message: Message, lost?: Lost): Promise<boolean> {
    decided.value = false
    handed = false
    received.value = false
    underway.value = message
    const sent = await deliver(async (target) => {
      const result = await sendPrompt(send, target, message, { lost, received: () => (received.value = true) })
      handed = result === 'done'
      // Die schnelle Zusage kommt ohne Quittung davor.
      received.value ||= handed
      return result
    })
    if (!sent) underway.value = undefined
    return sent
  }
  /** Was davon noch einmal mit derselben Kennung gehen muss. */
  const unconfirmed = (sent: boolean, message: Message): Message | undefined =>
    !sent && refused.value === 'unconfirmed' ? message : undefined

  /** `lost` erfährt, welche angehängten Einträge es nicht mehr gibt. */
  async function prompt(text: string, attached = nothingAttached, lost?: Lost): Promise<boolean> {
    if (busy.value) return false
    const message = messageOf(text, attached)
    handing.value = true
    // Schon jetzt: Wer den Chat öffnet, während sie unterwegs ist, schickt dieselbe.
    leaveOpen(message)
    const sent = await hand(message, lost)
    leaveOpen(unconfirmed(sent, message))
    // Erst nach dem Aufrufer, der Text und Anhänge wegräumt: Sonst ständen sie für einen Augenblick wieder da (278).
    setTimeout(() => (handing.value = false))
    return sent
  }

  let judged: Message | undefined
  /** Beantwortet die letzte Antwort mit einem Tipper; was im Eingabefeld steht, bleibt davon unberührt. */
  async function judge(text: string): Promise<void> {
    if (busy.value) return
    // Steht die offene schon im Verlauf, gilt der Tipper einer neueren Antwort.
    const again = judged?.text === text && !arrived(judged.request) ? judged : undefined
    const message = again ?? { request: crypto.randomUUID(), text, ...nothingAttached }
    judged = unconfirmed(await hand(message), message)
  }

  /** Eine verfallene geht unter ihrer alten Kennung: So kommt sie genau einmal an, und der Rechner legt ihre Anhänge dazu. */
  async function resend({ id: request, text, mentions = [] }: RemoteLapsed): Promise<void> {
    if (!busy.value) await hand({ ...nothingAttached, request, text, mentions })
  }

  const isOpen = (request: RemoteRequest): boolean =>
    !!view.value?.requests?.some((one) => requestKeyOf(one) === requestKeyOf(request))
  /** Fertig mit der Zusage des Rechners: Das neue Lesen des Chats hält niemanden auf (remote-control/367). */
  async function answer(given: Given, action: RemoteAction): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    refused.value = undefined
    answers.underway.value = given
    const result = await sendAnswer(send, action)
    let done: boolean
    if (result === 'done') {
      answers.accept(given)
      done = true
    } else {
      const before = readings
      await refresh()
      // Riss die Verbindung ab, kann sie angekommen sein: Dann ist die Anfrage nicht mehr offen.
      const lost = result === 'offline' || result === 'unconfirmed'
      done = lost && readings > before && !isOpen(given.request)
      if (!done) refused.value = lost && readings > before ? 'unconfirmed' : result
    }
    decided.value ||= done
    answers.underway.value = undefined
    busy.value = false
    void refresh()
    return done
  }

  /** Gebunden an das, was beim Tippen zu sehen war. */
  const binding = ({ runId, requestId, actionId }: RemoteRequest) => ({
    ...{ id, sequence: view.value?.sequence ?? 0 },
    ...{ runId, requestId, actionId }
  })
  /** `request`: die Anfrage, aus der heraus es gewählt wurde; ohne sie am Eingabefeld. */
  function allowAll(on: boolean, request?: RemoteRequest): Promise<boolean> {
    if (!request) return deliver((target) => sendAction(send, { ...target, decision: 'allow-all', on }))
    const { sequence } = binding(request)
    return answer({ request, decision: 'all' }, { id, sequence, decision: 'allow-all', on })
  }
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
    view: computed(() => answers.without(view.value)),
    fresh,
    failed,
    refresh,
    retry,
    archive,
    history,
    loading,
    loadEarlier: earlier,
    busy,
    refused,
    sending,
    received,
    news,
    swaps,
    awaited,
    handing,
    decided,
    answers,
    prompt,
    judge,
    resend,
    decide: (request: RemoteRequest, decision: 'approve' | 'approve-session' | 'deny') =>
      answer({ request, decision }, { ...binding(request), decision }),
    reply: (request: RemoteRequest, text: string) =>
      answer({ request, decision: 'reply' }, { ...binding(request), decision: 'reply', text }),
    allowAll,
    wake: (on: { file: string; text: string } | undefined) =>
      deliver((target) => sendAction(send, { ...target, decision: 'wake', ...(on && { on }) })),
    daily: (on: { time: string; text: string } | undefined) =>
      deliver((target) => sendAction(send, { ...target, decision: 'daily', ...(on && { on }) })),
    events: (change: 'allow' | 'forbid' | 'end', subscription?: string) =>
      deliver((target) =>
        sendAction(send, { ...target, decision: 'events', change, ...(subscription && { subscription }) })
      ),
    unlink: ({ kind, id }: LinkRef) =>
      deliver((target) => sendAction(send, { ...target, decision: 'unlink', link: { kind, id } })),
    rename: (name: string) => deliver((target) => sendAction(send, { ...target, decision: 'rename', name })),
    withdraw: (message: string) => deliver((target) => sendAction(send, { ...target, decision: 'withdraw', message })),
    goOn: () => deliver((target) => sendAction(send, { ...target, decision: 'go-on' })),
    interrupt: (runId: string) => deliver((target) => sendAction(send, { ...target, decision: 'interrupt', runId })),
    press: (key: TerminalKey, sequence: number) =>
      deliver((target) => sendAction(send, { ...target, decision: 'key', key }), sequence),
    type: (text: string) => deliver((target) => sendAction(send, { ...target, decision: 'type', text }))
  }
}
