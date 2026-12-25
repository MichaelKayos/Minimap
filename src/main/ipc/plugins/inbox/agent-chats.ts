/**
 * Die Chats des mitgelieferten Agenten (agents-actors-and-personas/71, Port `AgentChats`), wie die Inbox sie der
 * Laufzeit der Agenten über den Behälter der Beiträge gibt. Was die Zustellung der Inbox für Profile des Projekts tut,
 * berührt das nicht: Der Agent hat kein Profil im Projekt, also plant sie für ihn nie einen Turn.
 *
 * - **Belegt:** Gelesen wird aus dem Abgleich des Koordinators (`inspectCurrent`); nur eine Nachricht mit der Herkunft
 *   `verified` hat eine Quittung dieses Rechners. Eine Datei, die nur `human:owner` als Absender nennt, hat keine.
 * - **Jede:** Der Agent bekommt auch eine schlichte Nachricht. Ob der Mensch eine Antwort erwartet (`expectsResponse`),
 *   steht unverändert in ihr und entscheidet nur, ob Profile des Projekts starten.
 * - **Einmal:** Eine Nachricht, auf die der Agent im Chat schon geantwortet hat, ist nicht mehr offen, auch wenn sein
 *   Journal fehlt. Die Antwort trägt einen festen Schlüssel; der Schreiber der Inbox legt sie kein zweites Mal an.
 *   Antwortete inzwischen ein Profil des Projekts unter seiner Adresse, bleibt es bei dessen Antwort. Wessen eine ist,
 *   sagt das Journal der Veröffentlichungen, nicht der Agent.
 * - **Pause:** Pausen und Notstopp kommen aus der Zustellung der Inbox (`read`, `observe`); der Agent hält sich daran,
 *   auch an eine Pause unter seiner Kennung, obwohl ihm die Oberfläche keine anbietet. Ein Notstopp gilt sofort; bis
 *   seine Pause gespeichert ist, hält die Sperre im Speicher (`stopping`).
 * - **Gerade gesperrt (AGENT-35):** Kennt die Zustellung den Ordner noch nicht, ruht der Agent, denn eine Pause wäre
 *   nicht zu sehen. Beim ersten gefundenen Stamm fragt ihr Abo sofort nach (`arrived`); scheitert es, nennt `halt` es.
 * - **Ganz:** Was nicht in eine Datei der Inbox passt, geht in mehreren Nachrichten in den Chat (`partsOf`).
 */
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { INBOX_OWNER } from '../../../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../../../shared/brands'
import { measure } from '../../../../shared/prompts/clip'
import type { InboxCoordinator, InboxDelivery } from '../../../agent-inbox'
import { readAgentProfile } from '../../../agent-profiles'
import type { AgentChatMessage, AgentChats } from '../../../ports/agent-chats'
import type { EnvironmentFiles } from '../../../ports/environment-files'

interface ChatSources {
  coordinator: Pick<
    InboxCoordinator,
    'owned' | 'resolve' | 'inspectCurrent' | 'publish' | 'published' | 'acknowledge' | 'environmentsOf'
  >
  files: Pick<EnvironmentFiles, 'kind' | 'makeFolder' | 'readText'>
  delivery: Pick<InboxDelivery, 'read' | 'observe' | 'stopping' | 'journalFailed' | 'waits' | 'arrived'>
}

type Message = Pick<InboxMessage, 'id' | 'from' | 'to' | 'replyTo' | 'correlationId' | 'body'>

const address = (agentId: string) => `agent:${agentId}`
const always = async () => true
/** Unter welchem Schlüssel Teil `index` einer Antwort steht; der erste unter dem der Antwort. */
const partKey = (key: string, index: number) => (index ? `${key}/${index + 1}` : key)
const unavailable = { reason: 'unavailable' } as const

/** So viele Bytes trägt eine Nachricht höchstens; der Rest der 64 KiB einer Datei der Inbox ist für ihren Kopf. */
const PART_BYTES = 60_000

/** Der Text in Teilen, die je in eine Nachricht passen, möglichst am Ende einer Zeile getrennt. */
function partsOf(text: string): string[] {
  if (measure(text, 'bytes') <= PART_BYTES) return [text]
  const parts: string[] = []
  let start = 0
  while (start < text.length) {
    let end = start
    for (let used = 0; end < text.length;) {
      const point = String.fromCodePoint(text.codePointAt(end)!)
      used += measure(point, 'bytes')
      if (used > PART_BYTES) break
      end += point.length
    }
    const line = text.lastIndexOf('\n', end - 1) + 1
    if (end < text.length && line > (start + end) / 2) end = line
    parts.push(text.slice(start, end))
    start = end
  }
  return parts.filter((part) => part.trim())
}

export function inboxAgentChats({ coordinator, files, delivery }: ChatSources): AgentChats {
  async function threadsOf(root: AbsolutePath) {
    const resolved = await coordinator.resolve(root)
    if ('reason' in resolved) return undefined
    const current = await coordinator.inspectCurrent(resolved.value)
    return 'reason' in current ? undefined : { inbox: resolved.value, id: resolved.value.id, ...current.value }
  }

  /**
   * Steht unter der Adresse schon eine Antwort, die nicht vom Agenten ist? Hat er mit dieser Antwort im Chat selbst
   * schon begonnen, schreibt er sie zu Ende. `undefined`: gerade nicht festzustellen.
   */
  async function answeredByOther(
    inbox: Parameters<typeof coordinator.published>[0],
    agentId: string,
    { key, earlier = [] }: { key: string; earlier: readonly string[] | undefined },
    answers: readonly string[]
  ): Promise<boolean | undefined> {
    if (!answers.length) return false
    const own = async (keys: readonly string[]) => {
      const all = keys.flatMap((one) => answers.map((_, index) => partKey(one, index)))
      return coordinator.published(inbox, address(agentId), all)
    }
    const [current, before] = [await own([key]), await own(earlier)]
    if ('reason' in current || 'reason' in before) return undefined
    return !answers.some((id) => current.value.has(id)) && !answers.every((id) => before.value.has(id))
  }

  return {
    async rootOf(environment, agentId) {
      const found = await coordinator.owned(environment)
      if ('reason' in found) return found.reason === 'unavailable' ? unavailable : undefined
      const root = found.value
      // Das Abo der Zustellung wartet vielleicht noch auf seinen nächsten Versuch; ohne sie ruht der Agent.
      delivery.arrived(environment, root)
      // Ein Profil mit dieser Kennung, auch ein unlesbares, gehört dem Projekt: Dann ruht der mitgelieferte Agent.
      const own = await readAgentProfile(files, root, agentId)
      return 'reason' in own && own.reason === 'missing' ? root : undefined
    },
    async open(root, agentId) {
      const state = await threadsOf(root)
      if (!state) return unavailable
      const verified = new Set(state.pending.flatMap(({ id, origin }) => (origin === 'verified' ? [id] : [])))
      const actor = address(agentId)
      const open: AgentChatMessage[] = state.inventory.threads.flatMap(({ id: chat, messages }) => {
        const answered = new Set(messages.flatMap(({ from, replyTo }) => (from === actor && replyTo ? [replyTo] : [])))
        const waits = ({ id, from, to }: Message) =>
          from === INBOX_OWNER && to.includes(actor) && verified.has(id) && !answered.has(id)
        return messages.filter(waits).map(({ id, body }) => ({ chat, id, text: body }))
      })
      if (!open.length) return open
      const known = await coordinator.environmentsOf(state.inbox)
      // Ohne diese Angaben sähe eine Nachricht aus einem Worktree aus wie eine ohne: lieber beim nächsten Mal lesen.
      if ('reason' in known) return unavailable
      return open.map((message) => {
        const environment = known.value.get(message.id)
        return environment ? { ...message, environment } : message
      })
    },
    async reply(root, agentId, { chat, message, key, text, earlier }) {
      const state = await threadsOf(root)
      const thread = state?.inventory.threads.find(({ id }) => id === chat)
      const source = thread?.messages.find(({ id }: Message) => id === message)
      if (!state) return { reason: 'answer-unconfirmed' }
      if (!source) return { reason: 'chat-missing' }
      const answers = thread?.messages.filter(({ from, replyTo }) => from === address(agentId) && replyTo === message)
      const ids = (answers ?? []).map(({ id }) => id)
      const other = await answeredByOther(state.inbox, agentId, { key, earlier }, ids)
      if (other === undefined) return { reason: 'answer-unconfirmed' }
      if (other) return { ok: true }
      for (const [index, body] of partsOf(text).entries()) {
        const receipt = await coordinator.publish(
          root,
          {
            inboxId: state.id,
            actor: address(agentId),
            idempotencyKey: partKey(key, index),
            threadId: chat,
            to: [INBOX_OWNER],
            kind: 'response',
            body,
            expectsResponse: false,
            replyTo: message,
            correlationId: source.correlationId,
            references: []
          },
          always
        )
        // Nach einem Absturz kennt der Agent eine sehr lange Antwort nur gekürzt: Ein späterer Teil, der schon im Chat
        // steht, bleibt, wie er ist.
        if (!('reason' in receipt) || (index && receipt.reason === 'conflict')) continue
        return { reason: receipt.reason === 'archived' ? 'chat-archived' : 'answer-unconfirmed' }
      }
      // Beantwortet: Ein Profil mit seiner Kennung, das später entsteht, startet auf diese Nachricht nicht mehr. Ging
      // sie auch an andere, bleibt sie für deren Zustellung vorgemerkt.
      const pending = source.to.length === 1 ? state.pending.find(({ id }) => id === message) : undefined
      if (pending) await coordinator.acknowledge(root, pending)
      return { ok: true }
    },
    async paused(root, agentId) {
      const { journalAvailable, settings, pausedThreads, pausedAgents } = await delivery.read(root)
      const all = delivery.stopping(root) || !journalAvailable || settings.paused || !!pausedAgents?.includes(agentId)
      return (chat) => all || pausedThreads.includes(chat)
    },
    async halt(root) {
      if (await delivery.journalFailed(root)) return 'delivery-journal-unavailable'
      return delivery.waits(root) ? 'delivery-waiting' : undefined
    },
    follow(listener) {
      const known = new Map<AbsolutePath, string>()
      return delivery.observe({
        // Die Zustellung meldet auch jeden Fortschritt ihrer Turns; hier zählt nur, was `paused` liest.
        changed(root, { journalAvailable, settings, pausedThreads, pausedAgents }) {
          const stopping = delivery.stopping(root)
          const held = [stopping, journalAvailable, delivery.waits(root)]
          const state = JSON.stringify([...held, settings.paused, pausedThreads, pausedAgents])
          if (known.get(root) === state) return
          known.set(root, state)
          listener.changed(root)
        },
        emergency: (root) => listener.emergency(root)
      })
    }
  }
}
