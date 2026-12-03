import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import { describe, expect, it } from 'vitest'
import type { StopQuestion } from '../shared/session'
import { askStop, stopAnswerReceived } from './stop-question'

/** Ein Fenster, das sich merkt, was es gefragt wurde. */
function window() {
  const sent: StopQuestion[] = []
  const owner = Object.assign(new EventEmitter(), {
    isDestroyed: () => false,
    send: (_channel: string, question: StopQuestion) => void sent.push(question)
  })
  return { owner: owner as unknown as WebContents & EventEmitter, sent }
}

const question = { message: '„Entwurf“ beenden?', detail: 'Die Unterhaltung bleibt erhalten.' }

describe('Rückfrage vor dem Beenden in der Oberfläche', () => {
  it('zeigt die Frage im Fenster und nimmt nur dessen Antwort an', async () => {
    const asking = window()
    const other = window()
    const answer = askStop(asking.owner, question)
    const [sent] = asking.sent
    expect(sent).toMatchObject(question)

    stopAnswerReceived(sent!.requestId, true, other.owner)
    stopAnswerReceived(sent!.requestId, true, asking.owner)
    await expect(answer).resolves.toBe(true)
    expect(asking.owner.listenerCount('destroyed')).toBe(0)
  })

  it.each(['destroyed', 'render-process-gone', 'did-navigate'])('bricht ab bei „%s“', async (event) => {
    const { owner, sent } = window()
    const answer = askStop(owner, question)
    owner.emit(event)
    await expect(answer).resolves.toBe(false)
    // Eine späte Antwort ändert nichts mehr.
    stopAnswerReceived(sent[0]!.requestId, true, owner)
    expect(owner.eventNames()).toEqual([])
  })

  it('fragt ein geschlossenes Fenster nicht', async () => {
    const { owner, sent } = window()
    owner.isDestroyed = () => true
    await expect(askStop(owner, question)).resolves.toBe(false)
    expect(sent).toEqual([])
  })
})
