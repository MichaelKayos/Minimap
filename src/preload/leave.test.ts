import { describe, expect, it, vi } from 'vitest'
import { leaveListener, type LeaveIpc } from './leave'

function fakeIpc() {
  let handler: ((event: unknown, value: unknown) => void) | undefined
  const ipc: LeaveIpc = { on: vi.fn((_channel, listener) => (handler = listener)) }
  return { ipc, ask: (requestId: number) => handler?.({}, requestId) }
}

describe('leaveListener', () => {
  it('antwortet selbst mit Ja, solange die Oberfläche nicht angemeldet ist', () => {
    const { ipc, ask } = fakeIpc()
    const answerYes = vi.fn()
    leaveListener(ipc, 'app.leave-requested', answerYes)

    ask(1)

    expect(ipc.on).toHaveBeenCalledWith('app.leave-requested', expect.any(Function))
    expect(answerYes).toHaveBeenCalledWith(1)
  })

  it('gibt die Frage nur an die letzte Anmeldung, und eine alte Abmeldung löscht sie nicht', () => {
    const { ipc, ask } = fakeIpc()
    const answerYes = vi.fn()
    const subscribe = leaveListener(ipc, 'app.leave-requested', answerYes)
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
