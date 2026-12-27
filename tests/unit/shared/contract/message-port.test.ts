/**
 * Rahmen über einen MessagePort (architecture/115): die Hülle `{ frame }`, der
 * Grund als letzte Nachricht `{ close }` und das Ende, wenn der Port ohne Grund
 * schließt. Ein Kanalpaar im Speicher in der Form von `MessagePortMain`, ohne
 * Node; den Rundlauf über einen echten Kanal prüft der Adapter
 * (`tests/unit/main/adapters/electron/extension-host-port.test.ts`).
 */
import { describe, expect, it, vi } from 'vitest'
import { portStream, type MessagePortLike } from '@src/shared/contract/message-port'

interface MemoryPort extends MessagePortLike {
  readonly sent: unknown[]
  /** Eine Nachricht der Gegenseite kommt an. */
  arrive(data: unknown): void
  /** Die Gegenseite ist weg. */
  drop(): void
  readonly started: boolean
}

function memoryPort(): MemoryPort {
  const onMessage: Array<(event: { data: unknown }) => void> = []
  const onClose: Array<() => void> = []
  let started = false
  const on = (event: 'message' | 'close', listener: (event: { data: unknown }) => void): void => {
    if (event === 'message') onMessage.push(listener)
    else onClose.push(() => listener({ data: undefined }))
  }
  return {
    sent: [],
    get started() {
      return started
    },
    postMessage(message) {
      this.sent.push(message)
    },
    on: on as MessagePortLike['on'],
    start: () => void (started = true),
    close: () => onClose.forEach((listener) => listener()),
    arrive: (data) => onMessage.forEach((listener) => listener({ data })),
    drop: () => onClose.forEach((listener) => listener())
  }
}

function listening(port: MemoryPort) {
  const stream = portStream(port)
  const frames: unknown[] = []
  const closed = vi.fn()
  stream.receive({ frame: (value) => void frames.push(value), closed })
  return { stream, frames, closed }
}

describe('Rahmen über einen MessagePort', () => {
  it('schickt jeden Rahmen in der Hülle und gibt angekommene ohne Hülle weiter, erst nach start', () => {
    const port = memoryPort()
    const { stream, frames } = listening(port)

    stream.post({ type: 'msg', channel: 'a.b' })
    port.arrive({ frame: { type: 'evt', channel: 'a.c', value: 1 } })

    expect(port.started).toBe(true)
    expect(port.sent).toEqual([{ frame: { type: 'msg', channel: 'a.b' } }])
    expect(frames).toEqual([{ type: 'evt', channel: 'a.c', value: 1 }])
  })

  it('was keine Hülle hat, geht roh weiter, damit der Empfänger es ablehnt', () => {
    const port = memoryPort()
    const { frames } = listening(port)

    port.arrive('kein Rahmen')
    port.arrive({ close: 'kein Grund' })

    expect(frames).toEqual(['kein Rahmen', { close: 'kein Grund' }])
  })

  it('schließen schickt den Grund als letzte Nachricht, danach geht nichts mehr hinaus', () => {
    const port = memoryPort()
    const { stream, closed } = listening(port)

    stream.close('build-mismatch')
    stream.post({ type: 'msg', channel: 'a.b' })
    stream.close('closed')

    expect(port.sent).toEqual([{ close: 'build-mismatch' }])
    expect(closed).toHaveBeenCalledTimes(1)
    expect(closed).toHaveBeenCalledWith('build-mismatch')
  })

  it('der Grund der Gegenseite kommt einmal an, danach kein Rahmen mehr', () => {
    const port = memoryPort()
    const { stream, frames, closed } = listening(port)

    port.arrive({ close: 'protocol-mismatch' })
    port.arrive({ frame: { type: 'evt', channel: 'a.c' } })
    stream.post({ type: 'msg', channel: 'a.b' })

    expect(closed).toHaveBeenCalledTimes(1)
    expect(closed).toHaveBeenCalledWith('protocol-mismatch')
    expect(frames).toEqual([])
    expect(port.sent).toEqual([])
  })

  it('schließt der Port ohne Grund, endet der Strom mit closed', () => {
    const port = memoryPort()
    const { closed } = listening(port)

    port.drop()
    port.drop()

    expect(closed).toHaveBeenCalledTimes(1)
    expect(closed).toHaveBeenCalledWith('closed')
  })

  it('ein Ende vor receive geht nicht verloren: Der Empfänger erfährt es beim Anmelden', () => {
    const dropped = memoryPort()
    const early = portStream(dropped)
    dropped.drop()
    const closed = vi.fn()
    early.receive({ frame: vi.fn(), closed })
    expect(closed).toHaveBeenCalledWith('closed')

    const own = portStream(memoryPort())
    own.close('slow-consumer')
    const later = vi.fn()
    own.receive({ frame: vi.fn(), closed: later })
    expect(later).toHaveBeenCalledWith('slow-consumer')
  })
})
