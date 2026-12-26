/**
 * Nachrichten vom Handy, die auf das Ende des laufenden Auftrags warten, weil der Anbieter im Lauf nichts annimmt
 * (remote-control/64). Sie liegen am Rechner und gehen der Reihe nach ab, auch wenn die Handyseite geschlossen ist. Nur ein
 * abgeschlossener Lauf löst die nächste aus; nach einem Abbruch, einem Fehler oder einer Ablehnung pausieren sie, bis
 * jemand sie fortsetzt. Sie enden mit der Freigabe: Danach gilt kein Zugang mehr, für den sie gingen.
 */
import { randomUUID } from 'node:crypto'
import type { RemoteReceipt, RemoteView } from '../../shared/remote'
import type { RemoteAttached } from '../../shared/remote/images'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type { Disposable } from '../ports/disposable'
import type { NativeItem } from './sources'

type RunId = Extract<NativeSnapshot, { phase: 'active' }>['runId']
/**
 * `early`: Es ging nichts hinaus, gleich noch einmal. `refused`: Sie bleibt liegen. `unclear`: Ob sie ankam, ist offen.
 * `revoked`: Der Zugang des Geräts ist entzogen.
 */
export type WaitingOutcome = 'sent' | 'early' | 'refused' | 'unclear' | 'revoked'
/** Mit `after` geht sie von selbst auf diesen Lauf; ohne hat gerade jemand „Fortsetzen“ gewählt. */
export type StartWaiting = (commandId: string, after: RunId | undefined) => Promise<WaitingOutcome>
interface Message {
  text: string
  attached: RemoteAttached | undefined
  start: StartWaiting
}
interface Queue {
  messages: (Message & { id: string })[]
  /** Der Lauf, auf dessen Abschluss sie warten; ohne pausieren sie. */
  after: RunId | undefined
  sending: boolean
  /** Bei der ersten ist offen, ob sie ankam. */
  unclear: boolean
  listening: Disposable
}

const MOST = 10
/** So oft und in diesem Abstand geht eine Nachricht noch einmal los, wenn der Chat seinen Lauf noch abschließt. */
const TRIES = 20
const PAUSE_MS = 250

const turnOf = (item: NativeItem, id: string) =>
  item.entry.conversation.history.find(({ commandId }) => commandId === id)
const arrived = (item: NativeItem, id: string): boolean =>
  !!turnOf(item, id)?.events.some(({ kind }) => kind === 'started')
const denies = (event: NativeEvent): boolean =>
  event.kind === 'resolved' && (event.decision === 'deny' || event.decision === 'unknown')

export type WaitingMessages = ReturnType<typeof waitingMessages>

export function waitingMessages() {
  const queues = new Map<NativeItem, Queue>()
  const listeners = new Set<() => void>()
  const changed = (): void => listeners.forEach((listener) => listener())

  function drop(item: NativeItem, queue: Queue): void {
    queue.listening.dispose()
    queues.delete(item)
  }
  function shift(item: NativeItem, queue: Queue): void {
    queue.messages.shift()
    queue.unclear = false
    if (!queue.messages.length) drop(item, queue)
  }
  /** Ein Ereignis oder ein neuer Stand des Chats: Ist der erwartete Lauf vorbei? */
  function follow(item: NativeItem, queue: Queue): void {
    const { phase, lastRun } = item.snapshot
    if (queue.sending || queue.after === undefined || phase === 'active') return
    if (lastRun?.runId === queue.after && lastRun.result.kind === 'completed') void next(item, queue)
    else queue.after = undefined
  }
  /** Schickt die erste und wartet dann auf ihren Lauf. */
  async function next(item: NativeItem, queue: Queue): Promise<void> {
    const [first] = queue.messages
    if (!first || queue.sending) return
    queue.sending = true
    const outcome = await deliver(item, first, queue.after)
    queue.sending = false
    if (outcome === 'sent') shift(item, queue)
    if (outcome === 'revoked') {
      shift(item, queue)
      changed()
      return next(item, queue)
    }
    const state = item.snapshot
    const sent = outcome === 'sent'
    // Kam ihr jemand mit einem eigenen Auftrag zuvor, wartet sie auch den ab.
    if (sent || (outcome === 'early' && state.phase === 'active'))
      queue.after = state.phase === 'active' ? state.runId : state.lastRun?.runId
    else queue.after = undefined
    queue.unclear = outcome === 'unclear'
    follow(item, queue)
    changed()
  }
  async function deliver(item: NativeItem, message: Queue['messages'][number], after: RunId | undefined) {
    for (let tries = 1; ; tries++) {
      // Wirft die Übergabe, kann sie schon hinausgegangen sein: nie von selbst noch einmal.
      const outcome = await message.start(message.id, after).catch(() => 'unclear' as const)
      if (outcome !== 'early' || item.snapshot.phase === 'active' || tries === TRIES) return outcome
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
  }
  function open(item: NativeItem): Queue {
    const known = queues.get(item)
    if (known) return known
    const listening = item.subscribe(
      (event) => {
        if (denies(event)) queue.after = undefined
        follow(item, queue)
      },
      () => follow(item, queue)
    )
    const queue: Queue = { messages: [], after: undefined, sending: false, unclear: false, listening }
    queues.set(item, queue)
    return queue
  }

  return {
    onChanged(listener: () => void): Disposable {
      listeners.add(listener)
      return { dispose: () => void listeners.delete(listener) }
    },
    /** Reiht sie hinter den laufenden Auftrag; das setzt auch fort, was vor ihr pausierte. */
    add(item: NativeItem, message: Message): RemoteReceipt {
      const state = item.snapshot
      if (state.phase !== 'active') return { reason: 'changed' }
      const queue = open(item)
      if (queue.messages.length >= MOST) return { reason: 'unsuited' }
      queue.messages.push({ ...message, id: randomUUID() })
      if (!queue.unclear) queue.after = state.runId
      changed()
      return { value: true }
    },
    withdraw(item: NativeItem, id: string): RemoteReceipt {
      const queue = queues.get(item)
      const at = queue?.messages.findIndex((message) => message.id === id) ?? -1
      if (!queue || at < 0 || (queue.sending && at === 0)) return { reason: 'changed' }
      if (at === 0) shift(item, queue)
      else queue.messages.splice(at, 1)
      changed()
      return { value: true }
    },
    /** Setzt pausierte fort: gleich, wenn der Chat frei ist, sonst nach dem laufenden Auftrag. */
    goOn(item: NativeItem): RemoteReceipt {
      const queue = queues.get(item)
      const first = queue?.messages[0]
      if (!queue || !first || queue.sending || queue.after !== undefined) return { reason: 'changed' }
      // War sie doch angekommen, geht sie nicht noch einmal; sonst ist es ein neuer Auftrag.
      if (arrived(item, first.id)) shift(item, queue)
      else first.id = randomUUID()
      queue.unclear = false
      const state = item.snapshot
      if (state.phase === 'active') queue.after = state.runId
      else void next(item, queue)
      changed()
      return { value: true }
    },
    /** Was das Handy davon zeigt; eine, die schon im Verlauf steht, nicht mehr. */
    viewOf(item: NativeItem): Pick<RemoteView, 'waiting'> {
      const queue = queues.get(item)
      if (!queue) return {}
      const messages = queue.messages
        .filter(({ id }) => queue.unclear || !turnOf(item, id))
        .map(({ id, text, attached }) => ({
          id,
          text,
          ...(attached?.images && { images: attached.images.length }),
          ...(attached?.files && { files: attached.files.map(({ name }) => name) })
        }))
      if (!messages.length) return {}
      const paused = queue.after === undefined && !queue.sending
      return {
        waiting: {
          messages,
          ...(paused && { paused: true as const }),
          ...(queue.unclear && { unclear: true as const })
        }
      }
    }
  }
}
