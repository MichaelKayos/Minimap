import type { SessionStatus } from '../../../shared/session'
import { composing } from './native-composer'

/**
 * Absichten im Composer neben der Nachricht (native-agent-sessions/47, chatverlauf.md „Composer“): eine eigene
 * Antwort auf eine Interaktion (`own`, bleibt im lokalen Entwurf), eine Rückfrage (`ask`, ein Gesprächsbeitrag) und
 * die Bitte um eine interaktive Darstellung (`request`, Q12). Eine Absicht hat ihr eigenes Feld: Der
 * Nachrichtenentwurf mit Anhängen bleibt unberührt und ist nach „Zur Nachricht“ oder Escape wieder da.
 */
type IntentKind = 'own' | 'ask' | 'request'

export interface ComposerIntent {
  kind: IntentKind
  /** Art und Bezug (etwa `ask:<Interaktion>`): Unter ihm behält der Composer den Text, auch über eine andere Absicht. */
  key: string
  /** Der sichtbare Bezug: die konkrete Frage, Aufgabe oder Antwort. */
  subject: string
  /** Der Anfangstext des Felds (bei `own` der bisherige eigene Entwurf). */
  text?: string
  /**
   * Genau der Text, der an die Session geht (`ask`, `request`): nur die freigegebenen Felder und der eigene Text.
   * Die Vorschau zeigt ihn so.
   */
  released?: (text: string) => string
  /** Prüft die Bindung im Moment der Aktion; ein Wort nennt, warum sie nicht geht. */
  refusal: () => string | undefined
  /** Nur `own`: übernimmt den Text in den lokalen Entwurf, ohne zu senden. */
  apply?: (text: string) => void
}

/** Was die Session für Absichten gerade zulässt. */
export type ChatState = 'free' | 'running' | 'observing' | 'disconnected' | 'ended'

/** Beobachten und Trennung gehen vor; ohne Stand gilt die Session als getrennt. */
export function chatState(parts: {
  observing: boolean
  disconnected: boolean
  status: SessionStatus | undefined
  busy: boolean
}): ChatState {
  if (parts.observing) return 'observing'
  if (parts.disconnected || !parts.status) return 'disconnected'
  if (parts.status === 'ended') return 'ended'
  return parts.status === 'free' && !parts.busy ? 'free' : 'running'
}

/**
 * Was eine Taste im Feld einer Absicht tut: Enter bedient nur die beschriftete Aktion des Felds (`act`, darf sie
 * nicht: `hold`), nie eine Freigabe; Umschalt+Enter macht eine Zeile. Escape führt zur Nachricht (`leave`).
 * Während der Komposition (IME) nichts.
 */
export function intentKey(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'isComposing'> & { keyCode?: number },
  canAct: boolean
): 'act' | 'hold' | 'leave' | 'none' {
  if (composing(event)) return 'none'
  if (event.key === 'Escape') return 'leave'
  if (event.key !== 'Enter' || event.shiftKey) return 'none'
  return canAct ? 'act' : 'hold'
}
