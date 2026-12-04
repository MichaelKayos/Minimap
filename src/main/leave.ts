/**
 * Fragt die Oberfläche eines Fensters, ob es sich schließen lässt. Sie fragt
 * bei ungespeicherten Änderungen nach und antwortet erst, wenn der Nutzer
 * entschieden hat.
 */
import type { WebContents } from 'electron'
import { channels } from '../shared/channels'

let nextRequest = 1
const pending = new Map<number, { contents: WebContents; answer(allowed: boolean): void }>()

/** `true`: Das Fenster darf sich schließen. */
export function askToLeave(contents: WebContents): Promise<boolean> {
  if (contents.isDestroyed() || contents.isCrashed() || contents.isLoading()) {
    return Promise.resolve(true)
  }
  return new Promise((resolve) => {
    const id = nextRequest++
    const done = (allowed: boolean): void => {
      pending.delete(id)
      contents.removeListener('destroyed', gone)
      contents.removeListener('render-process-gone', gone)
      resolve(allowed)
    }
    // Ein Fenster, das es nicht mehr gibt, hat nichts mehr zu verlieren.
    const gone = (): void => done(true)
    contents.once('destroyed', gone)
    contents.once('render-process-gone', gone)
    pending.set(id, { contents, answer: done })
    contents.send(channels.leaveRequested, id)
  })
}

/** Nur das Fenster, das gefragt wurde, antwortet. */
export function answerLeave(requestId: unknown, allowed: unknown, from: WebContents): void {
  const request = typeof requestId === 'number' ? pending.get(requestId) : undefined
  if (request?.contents === from) request.answer(allowed === true)
}
