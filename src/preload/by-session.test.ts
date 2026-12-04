import { describe, expect, it, vi } from 'vitest'
import { bySession, type SessionIpc } from './by-session'

/** Wie ipcRenderer: merkt sich die Empfänger je Kanal. */
function fakeIpc() {
  const handlers = new Map<string, Array<(event: unknown, value: unknown) => void>>()
  const ipc: SessionIpc = {
    on: vi.fn((channel, handler) => {
      handlers.set(channel, [...(handlers.get(channel) ?? []), handler])
    })
  }
  const emit = (channel: string, value: unknown): void =>
    handlers.get(channel)?.forEach((handler) => handler({}, value))
  return { ipc, emit }
}

describe('bySession', () => {
  it('ruft bei 30 offenen Terminals je Ereignis genau einen Empfänger', () => {
    const { ipc, emit } = fakeIpc()
    const subscribe = bySession<{ sessionId: string }>(ipc, 'terminal.exit')
    const listeners = Array.from({ length: 30 }, (_, index) => {
      const listener = vi.fn()
      subscribe(`s${index}`, listener)
      return listener
    })

    emit('terminal.exit', { sessionId: 's7' })

    expect(ipc.on).toHaveBeenCalledTimes(1)
    expect(listeners.flatMap((listener) => listener.mock.calls)).toEqual([[{ sessionId: 's7' }]])
  })

  it('meldet nach dem Abmelden nichts mehr', () => {
    const { ipc, emit } = fakeIpc()
    const subscribe = bySession<{ sessionId: string }>(ipc, 'terminal.exit')
    const listener = vi.fn()

    subscribe('a', listener)()
    emit('terminal.exit', { sessionId: 'a' })

    expect(listener).not.toHaveBeenCalled()
  })

  it('lässt beim Ersetzen das neue Terminal angemeldet, auch wenn das alte sich abmeldet', () => {
    const { ipc, emit } = fakeIpc()
    const subscribe = bySession<{ sessionId: string }>(ipc, 'terminal.data')
    const old = vi.fn()
    const replacement = vi.fn()

    const stopOld = subscribe('a', old)
    subscribe('a', replacement)
    stopOld()
    emit('terminal.data', { sessionId: 'a' })

    expect(old).not.toHaveBeenCalled()
    expect(replacement).toHaveBeenCalledTimes(1)
  })
})
