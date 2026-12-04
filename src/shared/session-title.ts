/**
 * Wie eine Session in der Oberfläche heißt (L3, U17): ihr Titel, sonst
 * „Unbenannte Session“ mit den ersten Wörtern der frühesten Nachricht, die
 * Minimap kennt. Nie ein „–“.
 */
import type { Session } from './session'

const WORDS = 6
const LETTERS = 40

export function sessionTitle(
  session: Pick<Session, 'title' | 'lastMessage' | 'recentMessages'> | undefined,
  untitled: string
): string {
  const title = session?.title?.trim()
  if (title) return title
  const words = firstWords(session?.recentMessages?.[0] ?? session?.lastMessage)
  return words ? `${untitled}: ${words}` : untitled
}

function firstWords(message: string | undefined): string {
  const words = message?.trim().split(/\s+/).filter(Boolean) ?? []
  const shown = words.slice(0, WORDS).join(' ')
  if (shown.length > LETTERS) return `${shown.slice(0, LETTERS)}…`
  return words.length > WORDS ? `${shown} …` : shown
}
