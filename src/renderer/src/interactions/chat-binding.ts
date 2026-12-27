/**
 * Interaktionen im nativen Chat (native-agent-sessions/47, chatverlauf.md): welche Interaktionen eine Session im
 * Gespräch zeigt, woran eine Aktion dort gebunden ist und welche Felder eine Rückfrage freigibt. Chat und Übersicht
 * lesen denselben Stand (`FrameItem` aus dem Store); eine Aktion trägt dieselbe ID und gezeigte Fassung, der
 * Hauptprozess prüft sie im Moment der Aktion erneut.
 */
import type { InteractionChatMessages, ReleasedFields } from '../../../shared/i18n/de/interaction-chat'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { InteractionBlockKind } from '../../../shared/sessions/native-blocks/interaction'
import type { ChatState } from '../sessions/composer-intent'
import { sectionOf } from './decision-list'

type ChatRefusal = keyof InteractionChatMessages['refusal']

/** Was eine Aktion im Chat bindet: die Session des Chats, die Interaktion und die Fassung, die er zeigt. */
export interface ChatTarget {
  sessionId: string
  interactionId: string
  version: number
}

/**
 * Bindet eine Aktion an die gezeigte Fassung. Eine Antwort (`answer`: Senden, Ablehnen, eigene Antwort) geht über
 * den Hauptprozess und darf auch während eines Auftrags; eine Rückfrage (`ask`) ist ein Gesprächsbeitrag und braucht
 * eine freie Session, sie wartet nicht in der Warteschlange. Beobachter und getrennte Ansichten lösen nichts aus.
 * Die Bindung hängt an der Interaktion, nicht am Lauf: Eine Antwort wird auch über Läufe zugestellt (08).
 */
export function bindInChat(
  item: FrameItem | undefined,
  target: ChatTarget,
  state: ChatState,
  action: 'answer' | 'ask'
): { interactionId: string; version: number } | { reason: ChatRefusal } {
  if (!item || item.interactionId !== target.interactionId) return { reason: 'missing' }
  if (item.sessionId !== target.sessionId) return { reason: 'other-session' }
  if (state === 'observing' || state === 'disconnected') return { reason: state }
  if (action === 'answer' && item.state !== 'pending') return { reason: 'final' }
  if (item.version !== target.version) return { reason: 'stale' }
  if (action === 'ask' && (state === 'running' || state === 'ended')) return { reason: state }
  return { interactionId: item.interactionId, version: item.version }
}

/**
 * Was eine Rückfrage oder Bitte freigibt: Name, ID, Fassung, Fragetext und auf Wunsch die Fundstelle (Ticket 18). Nie
 * Auswahl, Entwurf, Antwort, Markierungstext oder Live-Werte.
 */
export function releasedFields(item: FrameItem, place?: string): ReleasedFields {
  return {
    name: item.title || item.question.text || item.interactionId,
    id: item.interactionId,
    version: item.version,
    ...(item.question.text !== undefined && { question: item.question.text }),
    ...(place !== undefined && { place })
  }
}

/** Die Rückfrage, wie die Session sie erhält; `place` nennt die Fundstelle (Ticket 18). */
export const askMessage = (words: InteractionChatMessages, item: FrameItem, text: string, place?: string): string =>
  words.askText(releasedFields(item, place), text.trim())

/** Die Bitte um eine interaktive Darstellung (Q12): der aktuellen Interaktion, ohne eine der letzten Antwort. */
export const requestMessage = (words: InteractionChatMessages, item: FrameItem | undefined): string =>
  item ? words.requestText(releasedFields(item)) : words.requestLatest

/**
 * Die Interaktionen einer Session, die der Chat am Ende zeigt: nur solange sie offen sind (auch mit ausstehender
 * Zustellung), ohne erledigte und ohne die im Verlauf verankerten; ein Block bleibt an seiner Stelle.
 */
export const chatItems = (items: readonly FrameItem[], sessionId: string, anchored: ReadonlySet<string>): FrameItem[] =>
  items.filter(
    (item) =>
      item.sessionId === sessionId &&
      item.state !== 'closed' &&
      sectionOf(item) !== 'done' &&
      !anchored.has(item.interactionId)
  )

/** Die Art aus dem Zweck; geführte Schritte nennt nur ein Block im Verlauf. */
export const kindOf = (item: FrameItem): InteractionBlockKind => item.purpose ?? 'decision'
