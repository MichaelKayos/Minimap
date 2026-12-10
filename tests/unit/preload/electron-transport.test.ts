import { describe, expect, it } from 'vitest'
import { electronTransport, type RendererIpc } from '../../../src/preload/electron-transport'
import { ipcError, remoteFailure } from '../../../src/shared/failure'
import { transportConformance, type TransportUnderTest } from '../shared/contract/transport-conformance'

/**
 * `ipcRenderer` und `ipcMain` hinter dem Router nachgebaut, wie Electron sie
 * verbindet: eine Leitung in Reihenfolge, ein Handler je Kanal, und eine
 * Ablehnung kommt als „Error invoking remote method '<kanal>': “ und
 * `String(fehler)` an.
 */
function electron(): TransportUnderTest {
  const handlers = new Map<string, (input: unknown) => unknown>()
  const listeners = new Map<string, Array<(event: unknown, ...args: unknown[]) => void>>()
  const remote = (channel: string, text: string): Error =>
    new Error(`Error invoking remote method '${channel}': ${text}`)
  const ipc: RendererIpc = {
    invoke: (channel, ...args) => {
      const handler = handlers.get(channel)
      if (!handler) return Promise.reject(remote(channel, `No handler registered for '${channel}'`))
      let result: unknown
      try {
        result = handler(args[0])
      } catch (error) {
        return Promise.reject(remote(channel, String(ipcError(error))))
      }
      return Promise.resolve(result)
    },
    send: (channel, ...args) => {
      handlers.get(channel)?.(args[0])
    },
    on: (channel, listener) => {
      listeners.set(channel, [...(listeners.get(channel) ?? []), listener])
    }
  }
  return {
    transport: electronTransport(ipc, { host: { id: 'linux' }, language: 'de' }),
    handle: (channel, handler) => void handlers.set(channel, handler),
    emit: (channel, value) => listeners.get(channel)?.forEach((listener) => listener({ sender: 'Hauptprozess' }, value))
  }
}

transportConformance('Electron', electron)

describe('Electron-Transport', () => {
  it('macht aus einem Fehler von Electron selbst einen unerwarteten, ohne Vorsatz', async () => {
    const { transport } = electron()

    const error: unknown = await transport.invoke('kein.handler', undefined).catch((rejection: unknown) => rejection)

    expect(error).toBeInstanceOf(Error)
    expect(remoteFailure(error)).toEqual({ kind: 'unexpected', message: "No handler registered for 'kein.handler'" })
  })

  it('gibt das Ereignis ohne das Electron-Ereignis weiter', () => {
    const { transport, emit } = electron()
    const seen: unknown[] = []
    void transport.on('t.changed', (value) => seen.push(value))

    emit('t.changed', { a: 1 })

    expect(seen).toEqual([{ a: 1 }])
  })
})
