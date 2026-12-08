/**
 * Eine Rückfrage, die die Oberfläche eines Fensters zeigt statt einer Meldung
 * des Systems. Sie endet immer: Schließt, stürzt oder lädt das Fenster neu,
 * gilt sie als abgebrochen.
 */
import type { WebContents } from 'electron'
import { scopeOf } from './ipc/window-scope'

interface WindowQuestions<T> {
  /** Stellt die Frage; `send` schickt sie mit ihrer Nummer ans Fenster. */
  ask(owner: WebContents, send: (requestId: number) => void): Promise<T>
  /** Nur das Fenster, das gefragt wurde, darf antworten. */
  answer(requestId: number, value: T, from: WebContents): void
}

/** Eine Art Rückfrage mit eigenen Nummern. `cancelled` gilt, wenn keine Antwort mehr kommt. */
export function windowQuestions<T>(cancelled: T): WindowQuestions<T> {
  const open = new Map<number, { owner: WebContents; answer(value: T): void }>()
  let last = 0
  return {
    answer(requestId, value, from) {
      const question = open.get(requestId)
      if (question?.owner === from) question.answer(value)
    },
    ask(owner, send) {
      if (owner.isDestroyed()) return Promise.resolve(cancelled)
      const requestId = ++last
      return new Promise((resolve) => {
        // Endet mit dem Bereich des Fensters: Schließen, Absturz, Neuladen. Nach dem
        // Neuladen kennt das Fenster die Frage nicht mehr.
        const scope = scopeOf(owner)
        const pending = { dispose: () => done(cancelled) }
        function done(value: T): void {
          if (!open.delete(requestId)) return
          scope.disown(pending)
          resolve(value)
        }
        open.set(requestId, { owner, answer: done })
        scope.own(pending)
        send(requestId)
      })
    }
  }
}
