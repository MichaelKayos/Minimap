/**
 * Der Stand eines Minimap-Agenten je Nachricht für den Chat (agents-actors-and-personas/71, REL-4), in den Wörtern
 * einer Zustellung. Die Angaben kommen aus seiner Laufzeit (`AgentOverview.work`). Rein.
 */
import type { DeliveryStatus } from '../../../shared/agent-inbox/delivery'
import type { InboxMessage } from '../../../shared/agent-inbox/model'
import { INBOX_OWNER } from '../../../shared/agent-inbox/questions'
import type {
  AgentFault,
  AgentHalt,
  AgentOverview,
  AgentStatus,
  AgentWork
} from '../../../shared/contract/minimap-agents'

/** Eine Zeile unter der Nachricht: welcher Agent, sein Stand und beim Fehlschlag der Grund. */
export interface AgentWorkLine {
  key: string
  agent: string
  name: string
  message: string
  status: DeliveryStatus
  fault?: AgentFault | undefined
  /** Der Agent ruht, darum bleibt die Nachricht liegen. */
  held?: AgentStatus
  /** Die Inbox hält den Agenten an, darum wartet die Nachricht. */
  halted?: AgentHalt
}

type ChatMessage = Pick<InboxMessage, 'id' | 'from' | 'to' | 'replyTo'>

/** In diesem Stand liest der Agent keine Nachricht: Ohne Wort im Chat sähe sie wie verloren aus. */
const HELD: readonly AgentStatus[] = ['behavior-invalid', 'inactive', 'journal-unavailable']

export const isOpenWork = ({ state }: AgentWork): boolean => state === 'running' || state === 'queued'

type Chat = { id: string; messages: readonly ChatMessage[] }

const addressOf = (agent: AgentOverview): string => `agent:${agent.id}`

function lineOf(
  message: ChatMessage,
  agent: AgentOverview,
  workFor: (message: string) => AgentWork | undefined,
  isAnswered: (message: string) => boolean
): AgentWorkLine[] {
  if (message.from !== INBOX_OWNER || !message.to.includes(addressOf(agent))) return []
  const line = { key: `${agent.id}/${message.id}`, agent: agent.id, name: agent.name, message: message.id }
  const work = workFor(message.id)
  if (agent.halted && (work ? work.state === 'queued' : !isAnswered(message.id)))
    return [{ ...line, status: 'blocked', halted: agent.halted }]
  if (work) return [{ ...line, status: work.state, fault: work.fault }]
  if (!HELD.includes(agent.status) || isAnswered(message.id)) return []
  return [{ ...line, status: 'blocked', held: agent.status }]
}

/** Die Zeilen eines Chats in der Reihenfolge seiner Nachrichten; Beantwortetes ohne Fehlschlag hat keine. */
export function agentWorkLines({ id: chat, messages }: Chat, agents: readonly AgentOverview[]): AgentWorkLine[] {
  const known = agents.map((agent) => {
    const work = new Map(agent.work?.flatMap((entry) => (entry.chat === chat ? [[entry.message, entry] as const] : [])))
    const answered = new Set(messages.flatMap(({ from, replyTo }) => (from === addressOf(agent) ? [replyTo] : [])))
    return { agent, work, answered }
  })
  return messages.flatMap((message) =>
    known.flatMap(({ agent, work, answered }) =>
      lineOf(
        message,
        agent,
        (id) => work.get(id),
        (id) => answered.has(id)
      )
    )
  )
}

/** Die Zeilen unter einer Nachricht. Rechnet nur sie: Ein langer Chat ruft das je Nachricht auf. */
export function messageWorkLines(
  message: ChatMessage,
  { id: chat, messages }: Chat,
  agents: readonly AgentOverview[]
): AgentWorkLine[] {
  return agents.flatMap((agent) =>
    lineOf(
      message,
      agent,
      (id) => agent.work?.find((entry) => entry.chat === chat && entry.message === id),
      (id) => messages.some(({ from, replyTo }) => from === addressOf(agent) && replyTo === id)
    )
  )
}
