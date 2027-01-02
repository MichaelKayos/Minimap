/**
 * Welche beendeten Chats von selbst weitermachen (remote-control/543): die Minimap noch weckt, und die, deren Agent auf den
 * Nutzer wartet, denn mit dessen Antwort geht der Chat weiter (`answer-delivery.ts`). So lange halten sie ihr Ticket.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ChatWake, ChatWakes } from '../ports/chat-wakes'
import type { NativeReply } from '../ports/native-agent-provider'
import { listens } from './resting'
import type { AgentQuestions, NativeItem } from './sources'
import { eventsHalt, fileHalt } from './wake-limits'

/** Was davon noch weckt: kein abgelaufenes Abo und nichts, was erst weitergeht, wenn ein Mensch schreibt. */
function leftOf(wake: ChatWake, item: NativeItem, now: number): ChatWake {
  const file = fileHalt(item, wake) ? undefined : wake.file
  if (eventsHalt(item, wake, now) === 'run') return { file }
  const events = wake.events && { ...wake.events, items: wake.events.items.filter(({ until }) => until > now) }
  return { ...wake, file, events }
}

/**
 * Die Chats des Projekts, die Minimap noch weckt. Eine ausgeschaltete Freigabe zählt nicht als Ende: Mit ihr geht das
 * Wecken weiter. Ein Chat, der sich nicht lesen lässt, gilt als geweckt.
 */
export function wakingChats(
  wakes: Pick<ChatWakes, 'of' | 'sessions'>,
  find: (session: SessionId) => NativeReply<NativeItem>,
  now: number
): string[] {
  return wakes.sessions().filter((session) => {
    const wake = wakes.of(session)
    if (!wake) return false
    const found = find(session as SessionId)
    return 'value' in found ? listens(leftOf(wake, found.value, now)) : found.reason !== 'missing'
  })
}

/**
 * Welche der Chats auf eine Antwort des Nutzers warten oder eine bekamen, die noch nicht bei ihnen ist. Lassen sich die
 * Fragen nicht lesen, könnte jeder warten. Ohne die Erweiterung für Fragen wartet keiner.
 */
export async function askingChats(
  questions: () => AgentQuestions | undefined,
  root: AbsolutePath,
  chats: readonly string[]
): Promise<readonly string[]> {
  if (!chats.length) return []
  try {
    const from = questions()
    if (!from) return []
    const [asked, pending] = await Promise.all([from.list({ root }), from.pending({ root })])
    if (!('value' in asked) || !('value' in pending)) return chats
    const waiting = new Set([
      ...asked.value.filter(({ state }) => state === 'open').map(({ session }) => session),
      ...pending.value.filter(({ state }) => state === 'ready' || state === 'waiting').map(({ session }) => session)
    ])
    return chats.filter((chat) => waiting.has(chat))
  } catch {
    return chats
  }
}
