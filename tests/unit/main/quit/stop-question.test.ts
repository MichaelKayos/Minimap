import { EventEmitter } from 'node:events'
import type { WindowConnection } from '@src/main/ports/connection'
import { describe, expect, it, vi } from 'vitest'
import type { StopQuestion } from '@src/shared/session'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createStopQuestion } from '@src/main/quit/stop-question'
import { fakePage } from '@tests/fakes/connection'

/** Die Rückfrage mit ihrem Zustand, wie der Zusammenbau sie baut (architecture/94). */
const { askStop, stopAnswerReceived } = createStopQuestion()

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

let lastId = 0

/** Ein Fenster, das sich merkt, was es gefragt wurde. */
function window() {
  const sent: StopQuestion[] = []
  const owner = Object.assign(new EventEmitter(), {
    ...fakePage(++lastId),
    isClosed: () => false,
    send: (_channel: string, question: StopQuestion) => void sent.push(question)
  })
  return { owner: owner as unknown as WindowConnection & EventEmitter, sent }
}

const question = { message: '„Entwurf“ beenden?', detail: 'Die Unterhaltung bleibt erhalten.' }

describe('Rückfrage vor dem Beenden in der Oberfläche', () => {
  it('zeigt die Frage im Fenster und nimmt nur dessen Antwort an', async () => {
    const asking = window()
    const other = window()
    const answer = askStop(asking.owner, scopes.scopeOf, question)
    const [sent] = asking.sent
    expect(sent).toMatchObject(question)

    stopAnswerReceived(sent!.requestId, true, other.owner)
    stopAnswerReceived(sent!.requestId, true, asking.owner)
    await expect(answer).resolves.toBe(true)
    // Beantwortet, hält der Bereich des Fensters sie nicht mehr.
    scopes.endScopeOf(asking.owner)
  })

  it('bricht ab, wenn der Bereich des Fensters endet (Schließen, Absturz, Neuladen)', async () => {
    const { owner, sent } = window()
    const answer = askStop(owner, scopes.scopeOf, question)
    scopes.endScopeOf(owner)
    await expect(answer).resolves.toBe(false)
    // Eine späte Antwort ändert nichts mehr.
    stopAnswerReceived(sent[0]!.requestId, true, owner)
    expect(owner.eventNames()).toEqual([])
  })

  it('fragt ein geschlossenes Fenster nicht', async () => {
    const { owner, sent } = window()
    owner.isClosed = () => true
    await expect(askStop(owner, scopes.scopeOf, question)).resolves.toBe(false)
    expect(sent).toEqual([])
  })
})
