import * as v from 'valibot'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { apiOf, connect, createApi, type Transport } from '@src/shared/contract/client'
import { event, message, none, request, nothing } from '@src/shared/contract/define'
import { createFakeTransport } from '../../../support/fake-transport'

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
  const emit = (channel: string, value: unknown): void => handlers.get(channel)?.forEach((handler) => handler(value))
  return { transport, emit }
}

const area = {
  list: request('area.list', { in: none, out: v.array(v.string()) }),
  open: request('area.open', { in: v.string(), out: v.boolean() }),
  start: request('area.start', { in: v.optional(v.number()), out: nothing }),
  write: message('area.write', { in: v.object({ id: v.string(), data: v.string() }) }),
  changed: event('area.changed', v.array(v.string())),
  output: event('area.output', v.object({ id: v.string(), data: v.string() }), { key: 'id' })
}

describe('apiOf', () => {
  it('gibt Anfragen und Nachrichten mit dem Kanal und genau einem Argument weiter', async () => {
    const { transport } = fakeTransport()
    transport.invoke.mockResolvedValue(true)
    const api = apiOf(area, transport, connect(transport, ['area.changed']).listen)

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
    const api = apiOf(area, transport, connect(transport, ['area.changed']).listen)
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
    type Output = { id: string; data: string }
    expectTypeOf<Api['onOutput']>().toEqualTypeOf<{
      (key: string, listener: (value: Output) => void): () => void
      (listener: (value: Output) => void): () => void
    }>()
  })

  it('ordnet ein Ereignis mit Schlüssel je Wert zu, ohne Wert bekommt die Anmeldung jedes (architecture/95)', () => {
    const { transport, emit } = fakeTransport()
    const api = apiOf(area, transport, connect(transport, ['area.output']).listen)
    const first = vi.fn()
    const replaced = vi.fn()
    const all = vi.fn()

    api.onOutput('a', replaced)
    api.onOutput('a', first)
    api.onOutput(all)
    emit('area.output', { id: 'a', data: 'x' })
    emit('area.output', { id: 'b', data: 'y' })

    expect(replaced).not.toHaveBeenCalled()
    expect(first.mock.calls).toEqual([[{ id: 'a', data: 'x' }]])
    expect(all).toHaveBeenCalledTimes(2)
  })

  it('nimmt als Schlüssel nur ein Feld mit Text', () => {
    // @ts-expect-error `data` ist eine Zahl: danach lässt sich nicht zuordnen.
    event('area.bad', v.object({ id: v.string(), data: v.number() }), { key: 'data' })
  })
})

describe('connect', () => {
  it('meldet bei 30 Abonnenten eines Kanals genau einen Empfänger am Transport an', () => {
    const { transport, emit } = fakeTransport()
    const { listen } = connect(transport, ['area.changed'])
    const subscribers = Array.from({ length: 30 }, () => {
      const subscriber = vi.fn()
      listen('area.changed', subscriber)
      return subscriber
    })

    emit('area.changed', 1)

    expect(transport.on).toHaveBeenCalledTimes(1)
    for (const subscriber of subscribers) expect(subscriber).toHaveBeenCalledWith(1)
  })

  it('meldet jeden Kanal gleich beim Aufbau an, einmal, auch ohne Abonnenten', () => {
    const { transport } = fakeTransport()
    connect(transport, ['area.changed', 'area.other', 'area.changed'])

    expect(transport.on.mock.calls.map(([channel]) => channel)).toEqual(['area.changed', 'area.other'])
  })

  it('kennt nur die angemeldeten Kanäle', () => {
    const { transport } = fakeTransport()
    const { listen } = connect(transport, ['area.changed'])

    expect(() => listen('area.unbekannt', vi.fn())).toThrow('area.unbekannt')
  })

  it('verträgt das Abmelden während der Verteilung', () => {
    const { transport, emit } = fakeTransport()
    const { listen } = connect(transport, ['area.changed'])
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

  it('lässt einen werfenden Abonnenten die anderen nicht aufhalten und gibt den Fehler an onListenerError', () => {
    const { transport, emit } = fakeTransport()
    const connection = connect(transport, ['area.changed'])
    const reported = vi.fn()
    connection.onListenerError(reported)
    connection.listen('area.changed', () => {
      throw new Error('kaputt')
    })
    const other = vi.fn()
    connection.listen('area.changed', other)

    emit('area.changed', 1)

    expect(other).toHaveBeenCalledWith(1)
    expect(reported).toHaveBeenCalledWith(new Error('kaputt'))
  })

  it('schreibt den Fehler eines Abonnenten in die Konsole, solange die Oberfläche nichts gesetzt hat', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { transport, emit } = fakeTransport()
    const { listen } = connect(transport, ['area.changed'])
    listen('area.changed', () => {
      throw new Error('kaputt')
    })

    emit('area.changed', 1)

    expect(consoleError).toHaveBeenCalledWith(expect.any(String), new Error('kaputt'))
    consoleError.mockRestore()
  })

  it('ruft eine zweimal angemeldete Funktion zweimal', () => {
    const { transport, emit } = fakeTransport()
    const { listen } = connect(transport, ['area.changed'])
    const seen = vi.fn()
    listen('area.changed', seen)
    const stop = listen('area.changed', seen)

    emit('area.changed', 1)
    stop()
    emit('area.changed', 2)

    expect(seen.mock.calls).toEqual([[1], [1], [2]])
  })

  it('schickt bei synchroner Anmeldung sofort, ohne Schlange', () => {
    const { transport } = fakeTransport()
    const connection = connect(transport, ['area.changed'])

    connection.send('area.write', 1)
    void connection.invoke('area.list', undefined)

    expect(transport.send).toHaveBeenCalledWith('area.write', 1)
    expect(transport.invoke).toHaveBeenCalledWith('area.list', undefined)
  })

  it('hält bei asynchroner Anmeldung Anfragen und Nachrichten zurück, bis alle Kanäle gelten, in Reihenfolge', async () => {
    const registrations: Array<() => void> = []
    const { transport } = fakeTransport()
    transport.on.mockImplementation(() => new Promise<void>((resolve) => registrations.push(resolve)))
    const order: string[] = []
    transport.send.mockImplementation((channel) => void order.push(channel))
    transport.invoke.mockImplementation((channel) => {
      order.push(channel)
      return Promise.resolve(channel)
    })
    const connection = connect(transport, ['area.changed', 'area.other'])

    connection.send('eins', undefined)
    const answer = connection.invoke('zwei', undefined)
    connection.send('drei', undefined)
    registrations[0]?.()
    await Promise.resolve()
    expect(order).toEqual([])

    registrations[1]?.()
    await connection.ready()
    connection.send('vier', undefined)

    expect(order).toEqual(['eins', 'zwei', 'drei', 'vier'])
    await expect(answer).resolves.toBe('zwei')
  })

  it('gibt eine gescheiterte Anmeldung an onListenerError und lässt Anfragen trotzdem hinaus', async () => {
    const { transport } = fakeTransport()
    transport.on.mockImplementation(() => Promise.reject(new Error('nicht angemeldet')))
    const connection = connect(transport, ['area.changed'])
    const reported = vi.fn()
    connection.onListenerError(reported)

    connection.send('area.write', 1)
    await connection.ready()

    expect(transport.send).toHaveBeenCalledWith('area.write', 1)
    expect(reported).toHaveBeenCalledWith(new Error('nicht angemeldet'))
  })
})

describe('createApi', () => {
  it('liest System und Sprache aus dem Transport', () => {
    const { transport } = fakeTransport()
    const api = createApi(transport)

    expect(api.host).toEqual({ id: 'linux' })
    expect(api.language).toBe('en')
  })

  it('baut jeden Bereich des Vertrags aus der Schleife, ohne ready (architecture/95)', () => {
    const api = createApi(fakeTransport().transport)

    expect(Object.keys(api).sort()).toEqual([...Object.keys(contract), 'host', 'language', 'onListenerError'].sort())
    expect(Object.keys(api.git).sort()).toEqual([
      'cancelPreparation',
      'discardIncomplete',
      'fileReview',
      'markdownHead',
      'onBranch',
      'onCheckout',
      'onLooked',
      'onPreparation',
      'onWorktreeSupport',
      'onWorktrees',
      'openWorktreeFile',
      'prepareWorktree',
      'reviewDiff',
      'revokeSetupApproval',
      'saveFileReview',
      'setupApproval',
      'showWorktreeFile',
      'watchBranch',
      'watchCheckout',
      'watchWorktrees',
      'worktreeDetails',
      'worktreeDiff',
      'worktreeText'
    ])
    // Die Verwaltung der Worktrees steht im Bereich der Kern-Erweiterung, mit den alten Kanälen (erweiterungen/08).
    expect(Object.keys(api.worktrees).sort()).toEqual([
      'cleanUp',
      'cleanUpPreview',
      'deleteKeptBranch',
      'openFolder',
      'removeEntries',
      'removeEntriesPreview',
      'removeWorktree',
      'worktreeCommit'
    ])
  })

  it('hat je Ereigniskanal genau einen Empfänger am Transport, auch je Terminal', () => {
    const { transport, emit } = fakeTransport()
    const api = createApi(transport)
    const first = vi.fn()
    const second = vi.fn()
    api.terminal.onData('a', first)
    api.terminal.onData('b', second)
    api.sessions.onChanged(vi.fn())
    api.sessions.onChanged(vi.fn())

    emit('terminal.data', { terminalId: 'b', phase: 'live', data: 'x' })

    const channels = transport.on.mock.calls.map(([channel]) => channel)
    expect(channels.filter((channel) => channel === 'terminal.data')).toHaveLength(1)
    expect(new Set(channels).size).toBe(channels.length)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith({ terminalId: 'b', phase: 'live', data: 'x' })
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

  it('meldet alle Ereigniskanäle beim Aufbau an, auch die je Session und die Frage zum Schließen', () => {
    const { transport } = fakeTransport()
    createApi(transport)

    const channels = transport.on.mock.calls.map(([channel]) => channel)
    expect(channels).toEqual(
      expect.arrayContaining([
        'sessions.changed',
        'terminal.data',
        'terminal.read-screen',
        'terminal.exit',
        'app.leave-requested'
      ])
    )
    expect(new Set(channels).size).toBe(channels.length)
  })

  it('bekommt bei asynchronem Anmelden ein Ereignis, das der Hauptprozess direkt nach der ersten Anfrage sendet', async () => {
    const fake = createFakeTransport({ asyncListen: true })
    fake.answer(contract.sessions.list, () => {
      fake.emit(contract.sessions.changed, { revision: 2, sessions: [] })
      return { revision: 1, sessions: [] }
    })
    const api = createApi(fake.transport)
    const changed = vi.fn()

    api.sessions.onChanged(changed)
    await api.sessions.list()

    expect(changed).toHaveBeenCalledTimes(1)
  })
})
