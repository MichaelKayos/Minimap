/**
 * Ein `Transport` (`src/shared/contract/client.ts`) ohne Hauptprozess und ohne
 * Vitest, damit `createApi` auch dort läuft, wo es kein `vi` gibt (Browser).
 * Anfragen beantwortet eine Tabelle von Handlern je Kanal, ohne Eintrag mit
 * `undefined`; Ereignisse löst `emit(kanal, wert)` aus. Die Zusagen am Typ
 * `Transport` hält er wie der Electron-Transport: Handler laufen in der
 * Reihenfolge der Aufrufe, ein Fehler eines Handlers kommt markiert an wie
 * hinter dem Router.
 */
import type { Transport } from '../../src/shared/contract/client'
import { ipcError } from '../../src/shared/failure'
import type { HostInfo } from '../../src/shared/host'
import type { Language } from '../../src/shared/i18n'

export interface FakeTransport {
  readonly transport: Transport
  /** Handler je Kanal für Anfragen und Nachrichten; sie dürfen jederzeit ersetzt werden. */
  readonly handlers: Map<string, (input: unknown) => unknown>
  /** Meldet ein Ereignis auf einem Kanal an den Empfänger, den `createApi` angemeldet hat. */
  emit(channel: string, value: unknown): void
}

export interface FakeTransportOptions {
  host?: HostInfo
  language?: Language
  /**
   * Meldet asynchron an, wie ein Transport mit `listen()` (Tauri): Eine
   * Anmeldung gilt erst nach einer Runde der Ereignisschleife, was davor
   * kommt, geht verloren.
   */
  asyncListen?: boolean
}

export function createFakeTransport(options: FakeTransportOptions = {}): FakeTransport {
  const handlers = new Map<string, (input: unknown) => unknown>()
  const receivers = new Map<string, (value: unknown) => void>()
  return {
    handlers,
    transport: {
      invoke: (channel, input) => {
        // Der Handler läuft gleich, damit Anfragen und Nachrichten in der Reihenfolge der Aufrufe ankommen.
        let result: unknown
        try {
          result = handlers.get(channel)?.(input)
        } catch (error) {
          return Promise.reject(ipcError(error))
        }
        return Promise.resolve(result).catch((error: unknown) => {
          throw ipcError(error)
        })
      },
      send: (channel, input) => {
        handlers.get(channel)?.(input)
      },
      on: (channel, listener) => {
        if (!options.asyncListen) {
          receivers.set(channel, listener)
          return
        }
        return new Promise<void>((resolve) => {
          setTimeout(() => {
            receivers.set(channel, listener)
            resolve()
          }, 0)
        })
      },
      boot: { host: options.host ?? { id: 'win32' }, language: options.language ?? 'de' }
    },
    emit: (channel, value) => receivers.get(channel)?.(value)
  }
}
