/**
 * Das Bild eines Terminals: Was es gerade zeigt, kennt nur das Fenster, dort
 * läuft xterm.js. Die App fragt (`terminal.readScreen`) und wartet kurz auf die
 * Antwort; antworten darf nur das gefragte Fenster. Gebraucht beim Umbenennen.
 */
import { terminal } from '../../shared/contract/terminal'
import type { TerminalScreen, TerminalScreenRequest } from '../../shared/terminal'
import { publish } from '../page/publish'
import type { WindowConnection } from '../ports/connection'
import type { SessionId } from '../../shared/brands'

/** So lange darf ein Fenster brauchen, um zu sagen, was ein Terminal zeigt. */
const SCREEN_TIMEOUT_MS = 1_000

interface ScreenRequest {
  owner: WindowConnection
  answer(screen: TerminalScreen): void
}

/** Die offenen Fragen nach einem Bild, nach ihrer Nummer. */
export function createScreenRequests() {
  const requests = new Map<number, ScreenRequest>()
  let lastId = 0

  return {
    /** Fragt `owner`, was das Terminal der Session zeigt; ohne Antwort `undefined`. */
    ask(owner: WindowConnection, sessionId: SessionId, connection?: string): Promise<TerminalScreen | undefined> {
      if (owner.isClosed()) return Promise.resolve(undefined)
      const requestId = ++lastId
      return new Promise((resolve) => {
        const done = (screen?: TerminalScreen): void => {
          clearTimeout(timer)
          requests.delete(requestId)
          resolve(screen)
        }
        const timer = setTimeout(done, SCREEN_TIMEOUT_MS)
        requests.set(requestId, { owner, answer: done })
        const request: TerminalScreenRequest = { requestId, sessionId, ...(connection !== undefined && { connection }) }
        publish(owner, terminal.readScreen, request)
      })
    },
    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    received(requestId: number, screen: TerminalScreen, from: WindowConnection): void {
      const request = requests.get(requestId)
      if (request?.owner.id === from.id) request.answer(screen)
    }
  }
}
