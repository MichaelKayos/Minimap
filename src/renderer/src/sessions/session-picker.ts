import type { Session } from '../../../shared/session'
import { canOpen } from './session-facts'

/** Jede Session ist höchstens einmal offen: die Sessions aller Felder, ohne Leeres. */
export function openHereIds(ids: Iterable<string | null | undefined>): Set<string> {
  return new Set([...ids].filter((id): id is string => !!id))
}

/** Eine Karte ist gesperrt, wenn die Session schon hier offen ist oder ihr Ort unbekannt (und sie nirgends angehängt). */
export function isUnavailable(session: Session, openHere: ReadonlySet<string>, openIds: readonly string[]): boolean {
  return openHere.has(session.id) || !(canOpen(session) || openIds.includes(session.id))
}

/** Warum eine Karte gesperrt ist: schon in einem Feld offen, oder der Ort ist unbekannt; frei `undefined`. */
export function blockReason(state: {
  openHere: boolean
  unavailable: boolean
}): 'alreadyOpen' | 'locationUnknown' | undefined {
  if (state.openHere) return 'alreadyOpen'
  return state.unavailable ? 'locationUnknown' : undefined
}

/** Eine Karte der Gruppe „Sessions“ im Popup. */
export interface PickerSessionRow {
  session: Session
  /** Nicht wählbar (`isUnavailable`). */
  blocked: boolean
  /** Der Grund, der statt der Herkunft dasteht (`blockReason`). */
  reason: ReturnType<typeof blockReason>
  title: string
}

/** Der Titel der Karte, bei gesperrten mit dem Grund. */
export function cardTitle(
  title: string,
  state: { openHere: boolean; unavailable: boolean },
  words: { alreadyOpen: string; locationUnknown: string; withReason: (title: string, reason: string) => string }
): string {
  const reason = blockReason(state)
  return reason ? words.withReason(title, words[reason]) : title
}

/**
 * Die Zeile über den Knöpfen: das Gewählte, oder dass nichts verfügbar ist. Vor der Wahl
 * bleibt sie leer: Die Karten sagen selbst, dass man eine wählt. Ohne Einträge sagt es
 * schon der leere Zustand.
 */
export function selectionLine(
  state: { selectedTitle: string | undefined; cannotChoose: boolean; nothingToChoose: boolean; noItems: boolean },
  words: { selected: (title: string) => string; noneAvailable: string }
): string {
  if (!state.cannotChoose && state.selectedTitle) return words.selected(state.selectedTitle)
  return state.nothingToChoose && !state.noItems ? words.noneAvailable : ''
}

/** Was die Karten „Neue Session“ und „Neues Terminal“ im Fenster „Daneben“ öffnen (terminal/56). */
export type NewKind = 'session' | 'shell'

/** Was im Fenster „Daneben“ gewählt ist: eine Session oder eine der beiden neuen Karten. */
export type PickerChoice =
  | { kind: 'session'; id: string }
  | { kind: 'shell'; id: string }
  | { kind: 'new'; what: NewKind }

/** Nur „Neue Session“ braucht Claude Code; „Neues Terminal“ sperrt nichts (Entscheidung 23). */
export function isNewBlocked(what: NewKind, sessionBlock: string | undefined): boolean {
  return what === 'session' && sessionBlock !== undefined
}
