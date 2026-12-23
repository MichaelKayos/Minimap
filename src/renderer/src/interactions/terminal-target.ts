/**
 * Welche Interaktion ein Verweis im Terminal und der Eintrag im Sessionkopf öffnen (agent-driven-interactions/34,
 * bedienung.md „Direktlink in der Terminal-Session“): nur eine Interaktion der Session, deren Terminal den Verweis
 * zeigt, und nur eine, die dieses Fenster kennt (seine Umgebung). Die Session kommt vom Terminal, nie vom Verweis.
 * Eine abgeschlossene Interaktion öffnet trotzdem: Sie zeigt ihre Antwort. Nach `/bg` oder `/clear` läuft die Session
 * unter einer neuen ID weiter; ihre früheren IDs (`replaces`, aus `continuedIn` und `clearedFrom`) zählen wie die eigene.
 */
import type { SessionId } from '../../../shared/brands'
import type { FrameItem } from '../../../shared/interactions/frame'
import { interactionOfLink } from '../../../shared/interactions/terminal-link'
import { byUrgency } from './frame-words'

/** Die Session des Terminals: ihre ID, mit der Kette früherer IDs, wenn die Liste sie kennt. */
type SessionChain = SessionId | { id: SessionId; replaces?: readonly SessionId[] | undefined }

const idsOf = (session: SessionChain): readonly SessionId[] =>
  typeof session === 'string' ? [session] : [session.id, ...(session.replaces ?? [])]

/** Warum ein Verweis nichts öffnet: kein bekanntes Ziel oder das einer anderen Session. */
type LinkRefusal = 'unknown' | 'other-session'

export function linkTarget(
  items: readonly FrameItem[],
  session: SessionChain,
  uri: string
): { item: FrameItem } | { reason: LinkRefusal } {
  const id = interactionOfLink(uri)
  const item = id && items.find((one) => one.interactionId === id)
  if (!item) return { reason: 'unknown' }
  return idsOf(session).includes(item.sessionId) ? { item } : { reason: 'other-session' }
}

/**
 * Was der Eintrag im Sessionkopf öffnet: die gewählte Interaktion, wenn sie zu dieser Session gehört (ihre Auswahl
 * und ihr Entwurf bleiben), sonst die dringendste der Session; ohne Interaktion der Session keinen Eintrag.
 */
export function headerTarget(
  items: readonly FrameItem[],
  session: SessionChain,
  chosen: string | undefined
): FrameItem | undefined {
  const ids = idsOf(session)
  const own = items.filter((item) => ids.includes(item.sessionId))
  return own.find((item) => item.interactionId === chosen) ?? [...own].sort(byUrgency)[0]
}

/** Die Art im Sessionkopf: Quiz und Bericht nach ihrem Zweck, eine reine Information als „Übersicht“. */
type EntryKind = 'decision' | 'quiz' | 'report' | 'overview'

export const entryKindOf = (item: FrameItem): EntryKind =>
  item.purpose ?? (item.state === 'published' ? 'overview' : 'decision')
