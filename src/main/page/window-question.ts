/**
 * Eine Rückfrage, die die Oberfläche eines Fensters zeigt statt einer Meldung
 * des Systems. Sie endet immer: Schließt, stürzt oder lädt das Fenster neu,
 * gilt sie als abgebrochen. Antwortet die Oberfläche nicht innerhalb von
 * `QUESTION_TIMEOUT_MS`, fragt stattdessen der Dialog des Systems (reliability/05).
 */
import type { ConnectionId } from '../../shared/brands'
import type { WindowConnection } from '../ports/connection'
import type { ScopeOf } from './connection-scope'

/** Wie lange die Oberfläche Zeit hat, bevor die App anders fragt. */
export const QUESTION_TIMEOUT_MS = 10_000

/** Eine Oberfläche, die eine Frage zeigen und beantworten kann. */
export function readyToAsk(page: WindowConnection): boolean {
  return !page.isClosed() && !page.isCrashed() && !page.isLoading()
}

interface WindowQuestions<T> {
  /**
   * Stellt die Frage; `send` schickt sie mit ihrer Nummer ans Fenster. Bleibt die
   * Antwort aus, gilt die der `unanswered`-Frage, etwa einer Meldung des Systems;
   * ohne sie wartet die Frage ohne Grenze.
   */
  ask(
    owner: WindowConnection,
    scopeOf: ScopeOf,
    send: (requestId: number) => void,
    unanswered?: () => Promise<T>
  ): Promise<T>
  /** Die Oberfläche zeigt die Rückfrage bereits an. Kein zweiter Systemdialog. */
  acknowledged(requestId: number, from: Pick<WindowConnection, 'id'>): void
  /** Nur das Fenster, das gefragt wurde, darf antworten; es gilt nach `page.id`. */
  answer(requestId: number, value: T, from: Pick<WindowConnection, 'id'>): void
}

/** Eine Art Rückfrage mit eigenen Nummern. `cancelled` gilt, wenn keine Antwort mehr kommt. */
export function windowQuestions<T>(cancelled: T): WindowQuestions<T> {
  const open = new Map<number, { ownerId: ConnectionId; answer(value: T): void; acknowledged(): void }>()
  let last = 0
  return {
    acknowledged(requestId, from) {
      const question = open.get(requestId)
      if (question?.ownerId === from.id) question.acknowledged()
    },
    answer(requestId, value, from) {
      const question = open.get(requestId)
      if (question?.ownerId === from.id) question.answer(value)
    },
    ask(owner, scopeOf, send, unanswered) {
      if (owner.isClosed()) return Promise.resolve(cancelled)
      const requestId = ++last
      return new Promise((resolve) => {
        // Endet mit dem Bereich des Fensters: Schließen, Absturz, Neuladen. Nach dem
        // Neuladen kennt das Fenster die Frage nicht mehr.
        const scope = scopeOf(owner)
        const pending = { dispose: () => done(cancelled) }
        function done(value: T): void {
          if (!finish()) return
          resolve(value)
        }
        function finish(): boolean {
          if (!open.delete(requestId)) return false
          clearTimeout(timer)
          scope.disown(pending)
          return true
        }
        // Hängt die Oberfläche, ohne abzustürzen, würde die Frage sonst ewig offen bleiben.
        const timer = unanswered
          ? setTimeout(() => {
              if (finish()) resolve(unanswered())
            }, QUESTION_TIMEOUT_MS)
          : undefined
        open.set(requestId, { ownerId: owner.id, answer: done, acknowledged: () => clearTimeout(timer) })
        scope.own(pending)
        send(requestId)
      })
    }
  }
}
