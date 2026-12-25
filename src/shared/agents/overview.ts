/**
 * Der Status eines Agenten als Wort (agents-actors-and-personas/71, E152): aus seinem Weltbild und dem, was die
 * Laufzeit über ihn weiß. Rein.
 */
import {
  MAX_AGENT_WORK,
  type AgentFault,
  type AgentHalt,
  type AgentStatus,
  type AgentWork
} from '../contract/minimap-agents'
import type { ChatWorld, World } from './world'

/** Was vor dem Weltbild zählt: warum der Agent gar nicht taktet. */
export type Hold = 'behavior-invalid' | 'inactive' | 'journal-unavailable'

/** Eine Wirkung, die beschlossen ist und nicht läuft, etwa ein Gedanke in einer pausierten Inbox (Laufzeit). */
type Rests = (chat: string, effectId: string) => boolean
const never: Rests = () => false

/** `halted`: Die Inbox hält den Agenten an. Was schon läuft, geht zu Ende und zählt bis dahin mehr. */
export function agentStatus(
  world: World,
  hold?: Hold,
  rests = never,
  halted?: AgentHalt
): { status: AgentStatus; fault?: AgentFault } {
  if (hold) return { status: hold }
  const thinks = Object.entries(world.chats).some(([name, chat]) =>
    chat.thoughts.some(({ state, effectId }) => state === 'running' && !rests(name, effectId))
  )
  if (thinks) return { status: 'thinking' }
  if (halted) return { status: 'halted' }
  // Der Nutzer hat gestoppt; das ist kein Ausfall.
  if (world.fault?.reason === 'canceled') return { status: 'waiting' }
  if (!world.fault) return { status: 'waiting' }
  const { kind, reason } = world.fault
  return { status: kind === 'brain' ? 'brain-failed' : 'delivery-failed', fault: reason }
}

type Message = ChatWorld['messages'][number]

function workOf(
  { thoughts, receipts }: ChatWorld,
  { id, state }: Message,
  rests: (effectId: string) => boolean
): Pick<AgentWork, 'state' | 'fault'> | undefined {
  if (state === 'undelivered') {
    const reason = Object.values(receipts).find(({ effect, reason }) => effect.message === id && reason)?.reason
    return { state: 'failed', ...(reason && { fault: reason }) }
  }
  const thought = thoughts.findLast(({ message }) => message === id)
  if (thought?.state === 'running') return { state: rests(thought.effectId) ? 'queued' : 'running' }
  if (thought?.fault)
    return thought.fault === 'canceled' ? { state: 'canceled' } : { state: 'failed', fault: thought.fault }
  const waits = Object.values(receipts).some(({ effect }) => effect.message === id && rests(effect.effectId))
  return state === 'unanswered' || state === 'in-thought' || waits ? { state: 'queued' } : undefined
}

/**
 * Der Stand je Nachricht für den Chat (REL-4): was wartet, woran der Agent denkt und was scheiterte; Beantwortetes
 * fehlt. Offenes steht vorn, damit die Grenze des Vertrags nur alte Fehlschläge abschneidet. Ohne lesbares Journal
 * bliebe ein Gedanke für immer laufend: Dann gibt es keinen Stand, und der Status des Agenten nennt den Grund.
 */
export function agentWork(world: World, hold?: Hold, rests = never): AgentWork[] {
  if (hold === 'journal-unavailable') return []
  const all = Object.entries(world.chats).flatMap(([chat, known]) =>
    known.messages.flatMap((message) => {
      const work = workOf(known, message, (effectId) => rests(chat, effectId))
      return work ? [{ chat, message: message.id, ...work }] : []
    })
  )
  const open = all.filter(({ state }) => state === 'running' || state === 'queued')
  const ended = all.filter((work) => !open.includes(work)).toReversed()
  return [...open, ...ended].slice(0, MAX_AGENT_WORK)
}
