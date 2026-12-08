import type { Session } from '../../shared/session'
import { canOpen } from './stores/terminals'

/** Jede Session ist höchstens einmal offen: die aktive oder gelesene und die zweite Hälfte. */
export function openHereIds(
  firstId: string | null | undefined,
  secondId: string | null | undefined
): Set<string> {
  return new Set([firstId, secondId].filter((id): id is string => !!id))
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
