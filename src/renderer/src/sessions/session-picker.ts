import type { Session } from '../../../shared/session'
import { canOpen } from './session-facts'
import type { Edge } from '../shell/layout'

/** Jede Session ist höchstens einmal offen: die Sessions aller Felder, ohne Leeres. */
export function openHereIds(ids: Iterable<string | null | undefined>): Set<string> {
  return new Set([...ids].filter((id): id is string => !!id))
}

/** Eine Karte ist gesperrt, wenn die Session schon hier offen ist oder ihr Ort unbekannt (und sie nirgends angehängt). */
export function isUnavailable(session: Session, openHere: ReadonlySet<string>, openIds: readonly string[]): boolean {
  return openHere.has(session.id) || !(canOpen(session) || openIds.includes(session.id))
}

/** Der Titel der Karte, bei gesperrten mit dem Grund. */
export function cardTitle(
  title: string,
  state: { openHere: boolean; unavailable: boolean },
  words: { alreadyOpen: string; locationUnknown: string; withReason: (title: string, reason: string) => string }
): string {
  if (state.openHere) return words.withReason(title, words.alreadyOpen)
  return state.unavailable ? words.withReason(title, words.locationUnknown) : title
}

/** Was die Karten „Neue Session“ und „Neues Terminal“ im Fenster „Daneben“ öffnen (terminal/50). */
export type NewKind = 'session' | 'shell'

/** Was im Fenster „Daneben“ gewählt ist: eine Session oder eine der beiden neuen Karten. */
export type PickerChoice = { kind: 'session'; id: string } | { kind: 'new'; what: NewKind }

/** Nur „Neue Session“ braucht Claude Code; „Neues Terminal“ sperrt nichts (Entscheidung 23). */
export function isNewBlocked(what: NewKind, sessionBlock: string | undefined): boolean {
  return what === 'session' && sessionBlock !== undefined
}

const arrowEdges: Readonly<Record<string, Edge>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'top',
  ArrowDown: 'bottom'
}

/** Die Seite zu einer Pfeiltaste, sonst `undefined`. */
export function edgeOfArrow(key: string): Edge | undefined {
  return Object.hasOwn(arrowEdges, key) ? arrowEdges[key] : undefined
}
