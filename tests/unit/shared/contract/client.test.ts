import * as v from 'valibot'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { apiOf, createApi, eventHub, type Transport } from '../../../../src/shared/contract/client'
import { event, message, none, request, type } from '../../../../src/shared/contract/define'

/** Ein Transport wie das Preload-Skript, ohne Electron. `emit` spielt den Hauptprozess. */
function fakeTransport() {
  const handlers = new Map<string, Array<(value: unknown) => void>>()
  const transport = {
    invoke: vi.fn<Transport['invoke']>(() => Promise.resolve(undefined)),
    send: vi.fn<Transport['send']>(),
    on: vi.fn<Transport['on']>((channel, listener) => {
      handlers.set(channel, [...(handlers.get(channel) ?? []), listener])
    }),
    boot: { host: { id: 'linux' }, language: 'en' }
  } satisfies Transport
  const emit = (channel: string, value: unknown): void =>
    handlers.get(channel)?.forEach((handler) => handler(value))
  return { transport, emit }
}

const area = {
  list: request('area.list', { in: none, out: type<string[]>() }),
  open: request('area.open', { in: v.string(), out: type<boolean>() }),
  start: request('area.start', { in: v.optional(v.number()), out: type<void>() }),
  write: message('area.write', { in: v.object({ id: v.string(), data: v.string() }) }),
  changed: event('area.changed', type<string[]>())
}

afterEach(() => vi.unstubAllGlobals())

describe('apiOf', () => {
  it('gibt Anfragen und Nachrichten mit dem Kanal und genau einem Argument weiter', async () => {
    const { transport } = fakeTransport()
    transport.invoke.mockResolvedValue(true)
    const api = apiOf(area, transport, eventHub(transport))

    await expect(api.open('/projekt')).resolves.toBe(true)
    void api.list()
    void api.start()
    api.write({ id: 'a', data: 'x' })

    expect(transport.invoke.mock.calls).toStrictEqual([
      ['area.open', '/projekt'],
      ['area.list', undefined],
      ['area.start', undefined]
    ])
    expect(transport.send.mock.calls).toStrictEqual([['area.write', { id: 'a', data: 'x' }]])
  })

  it('meldet Ereignisse unter on… und meldet ab', () => {
    const { transport, emit } = fakeTransport()
    const api = apiOf(area, transport, eventHub(transport))
    const seen = vi.fn()

    const stop = api.onChanged(seen)
    emit('area.changed', ['eins'])
    stop()
    emit('area.changed', ['zwei'])

    expect(transport.on).toHaveBeenCalledWith('area.changed', expect.any(Function))
    expect(seen.mock.calls).toEqual([[['eins']]])
  })

  it('leitet die Typen aus dem Vertrag ab', () => {
    type Api = ReturnType<typeof apiOf<typeof area>>
    expectTypeOf<Api['list']>().toEqualTypeOf<() => Promise<string[]>>()
    expectTypeOf<Api['open']>().toEqualTypeOf<(input: string) => Promise<boolean>>()
    expectTypeOf<Api['start']>().toEqualTypeOf<(input?: number) => Promise<void>>()
    expectTypeOf<Api['write']>().toEqualTypeOf<(input: { id: string; data: string }) => void>()
    expectTypeOf<Api['onChanged']>().toEqualTypeOf<(listener: (value: string[]) => void) => () => void>()
  })
})

describe('eventHub', () => {
  it('meldet bei 30 Abonnenten eines Kanals genau einen Empfänger am Transport an', () => {
    const { transport, emit } = fakeTransport()
    const listen = eventHub(transport)
    const subscribers = Array.from({ length: 30 }, () => {
      const subscriber = vi.fn()
      listen('area.changed', subscriber)
      return subscriber
    })

    emit('area.changed', 1)

    expect(transport.on).toHaveBeenCalledTimes(1)
    for (const subscriber of subscribers) expect(subscriber).toHaveBeenCalledWith(1)
  })

  it('meldet erst beim ersten Abonnenten an, und dann sofort', () => {
    const { transport, emit } = fakeTransport()
    const listen = eventHub(transport)
    expect(transport.on).not.toHaveBeenCalled()

    const seen = vi.fn()
    listen('area.changed', seen)
    emit('area.changed', 'gleich')

    expect(seen).toHaveBeenCalledWith('gleich')
  })

  it('verträgt das Abmelden während der Verteilung', () => {
    const { transport, emit } = fakeTransport()
    const listen = eventHub(transport)
    const later = vi.fn()
    let stopLater = (): void => undefined
    const stopSelf = listen('area.changed', () => {
      stopSelf()
      stopLater()
    })
    const second = vi.fn()
    listen('area.changed', second)
    stopLater = listen('area.changed', later)

    emit('area.changed', 1)
    emit('area.changed', 2)

    expect(second.mock.calls).toEqual([[1], [2]])
    expect(later).not.toHaveBeenCalled()
  })

  it('lässt einen werfenden Abonnenten die anderen nicht aufhalten und verliert den Fehler nicht', () => {
    const deferred: Array<() => void> = []
    vi.stubGlobal('queueMicrotask', (task: () => void) => deferred.push(task))
    const { transport, emit } = fakeTransport()
    const listen = eventHub(transport)
    listen('area.changed', () => {
      throw new Error('kaputt')
    })
    const other = vi.fn()
    listen('area.changed', other)

    emit('area.changed', 1)

    expect(other).toHaveBeenCalledWith(1)
    expect(deferred).toHaveLength(1)
    expect(() => deferred[0]?.()).toThrow('kaputt')
  })

  it('ruft eine zweimal angemeldete Funktion zweimal', () => {
    const { transport, emit } = fakeTransport()
    const listen = eventHub(transport)
    const seen = vi.fn()
    listen('area.changed', seen)
    const stop = listen('area.changed', seen)

    emit('area.changed', 1)
    stop()
    emit('area.changed', 2)

    expect(seen.mock.calls).toEqual([[1], [1], [2]])
  })
})

describe('createApi', () => {
  it('liest System und Sprache aus dem Transport', () => {
    const { transport } = fakeTransport()
    const api = createApi(transport)

    expect(api.host).toEqual({ id: 'linux' })
    expect(api.language).toBe('en')
  })

  it('hat je Ereigniskanal genau einen Empfänger am Transport, auch je Session', () => {
    const { transport, emit } = fakeTransport()
    const api = createApi(transport)
    const first = vi.fn()
    const second = vi.fn()
    api.terminal.onData('a', first)
    api.terminal.onData('b', second)
    api.sessions.onChanged(vi.fn())
    api.sessions.onChanged(vi.fn())

    emit('terminal.data', { sessionId: 'b', data: 'x' })

    const channels = transport.on.mock.calls.map(([channel]) => channel)
    expect(channels.filter((channel) => channel === 'terminal.data')).toHaveLength(1)
    expect(new Set(channels).size).toBe(channels.length)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith({ sessionId: 'b', data: 'x' })
  })

  it('antwortet auf die Frage zum Schließen selbst mit Ja, solange niemand angemeldet ist', () => {
    const { transport, emit } = fakeTransport()
    const api = createApi(transport)

    emit('app.leave-requested', 4)
    const listener = vi.fn()
    api.app.onLeaveRequested(listener)
    emit('app.leave-requested', 5)

    expect(transport.send.mock.calls).toEqual([['app.answer-leave', { requestId: 4, allowed: true }]])
    expect(listener).toHaveBeenCalledWith(5)
  })
})
