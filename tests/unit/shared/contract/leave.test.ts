import { describe, expect, it, vi } from 'vitest'
import type { Listen } from '../../../../src/shared/contract/client'
import { leaveListener } from '../../../../src/shared/contract/leave'

function fakeListen() {
  let handler: ((value: unknown) => void) | undefined
  const listen = vi.fn<Listen>((_channel, listener) => {
    handler = listener
    return () => undefined
  })
  return { listen, ask: (requestId: number) => handler?.(requestId) }
}

describe('leaveListener', () => {
  it('antwortet selbst mit Ja, solange die Oberfläche nicht angemeldet ist', () => {
    const { listen, ask } = fakeListen()
    const answerYes = vi.fn()
    leaveListener(listen, 'app.leave-requested', answerYes)

    ask(1)

    expect(listen).toHaveBeenCalledWith('app.leave-requested', expect.any(Function))
    expect(answerYes).toHaveBeenCalledWith(1)
  })

  it('gibt die Frage nur an die letzte Anmeldung, und eine alte Abmeldung löscht sie nicht', () => {
    const { listen, ask } = fakeListen()
    const answerYes = vi.fn()
    const subscribe = leaveListener(listen, 'app.leave-requested', answerYes)
    const first = vi.fn()
    const second = vi.fn()

    const stopFirst = subscribe(first)
    const stopSecond = subscribe(second)
    stopFirst()
    ask(2)
    stopSecond()
    ask(3)

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith(2)
    expect(answerYes.mock.calls).toEqual([[3]])
  })
})
