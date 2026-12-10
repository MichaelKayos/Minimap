import { describe, expect, it, vi } from 'vitest'
import { byKey } from '../../../../src/shared/contract/by-key'
import type { Listen } from '../../../../src/shared/contract/client'

/** Wie die Verteilung des Clients: merkt sich die Abonnenten je Kanal. */
function fakeListen() {
  const handlers = new Map<string, Array<(value: unknown) => void>>()
  const listen = vi.fn<Listen>((channel, handler) => {
    handlers.set(channel, [...(handlers.get(channel) ?? []), handler])
    return () => undefined
  })
  const emit = (channel: string, value: unknown): void => handlers.get(channel)?.forEach((handler) => handler(value))
  return { listen, emit }
}

describe('byKey', () => {
  it('ruft bei 30 offenen Terminals je Ereignis genau einen Empfänger', () => {
    const { listen, emit } = fakeListen()
    const subscribe = byKey(listen, 'terminal.exit', 'sessionId')
    const listeners = Array.from({ length: 30 }, (_, index) => {
      const listener = vi.fn()
      subscribe(`s${index}`, listener)
      return listener
    })

    emit('terminal.exit', { sessionId: 's7' })

    expect(listen).toHaveBeenCalledTimes(1)
    expect(listeners.flatMap((listener) => listener.mock.calls)).toEqual([[{ sessionId: 's7' }]])
  })

  it('meldet nach dem Abmelden nichts mehr', () => {
    const { listen, emit } = fakeListen()
    const subscribe = byKey(listen, 'terminal.exit', 'sessionId')
    const listener = vi.fn()

    subscribe('a', listener)()
    emit('terminal.exit', { sessionId: 'a' })

    expect(listener).not.toHaveBeenCalled()
  })

  it('lässt beim Ersetzen das neue Terminal angemeldet, auch wenn das alte sich abmeldet', () => {
    const { listen, emit } = fakeListen()
    const subscribe = byKey(listen, 'terminal.data', 'sessionId')
    const old = vi.fn()
    const replacement = vi.fn()

    const stopOld = subscribe('a', old)
    subscribe('a', replacement)
    stopOld()
    emit('terminal.data', { sessionId: 'a' })

    expect(old).not.toHaveBeenCalled()
    expect(replacement).toHaveBeenCalledTimes(1)
  })

  it('ordnet nach dem Feld, das der Eintrag nennt, und übergeht Werte ohne dieses Feld', () => {
    const { listen, emit } = fakeListen()
    const subscribe = byKey(listen, 'area.changed', 'id')
    const listener = vi.fn()

    subscribe('x', listener)
    emit('area.changed', { sessionId: 'x' })
    emit('area.changed', null)
    emit('area.changed', { id: 'x' })

    expect(listener.mock.calls).toEqual([[{ id: 'x' }]])
  })
})
