/**
 * Ein `Transport` (`src/shared/contract/client.ts`) ohne Hauptprozess und ohne
 * Vitest, damit `createApi` auch dort läuft, wo es kein `vi` gibt (Browser).
 * Anfragen beantwortet eine Tabelle von Handlern je Kanal, ohne Eintrag mit
 * `undefined`; Ereignisse löst `emit(kanal, wert)` aus.
 */
import type { Transport } from '../../src/shared/contract/client'
import type { HostInfo } from '../../src/shared/host'
import type { Language } from '../../src/shared/i18n'

export interface FakeTransport {
  readonly transport: Transport
  /** Handler je Kanal für Anfragen und Nachrichten; sie dürfen jederzeit ersetzt werden. */
  readonly handlers: Map<string, (input: unknown) => unknown>
  /** Meldet ein Ereignis auf einem Kanal an den Empfänger, den `createApi` angemeldet hat. */
  emit(channel: string, value: unknown): void
}

export function createFakeTransport(boot?: { host?: HostInfo; language?: Language }): FakeTransport {
  const handlers = new Map<string, (input: unknown) => unknown>()
  const receivers = new Map<string, (value: unknown) => void>()
  return {
    handlers,
    transport: {
      invoke: (channel, input) => Promise.resolve(handlers.get(channel)?.(input)),
      send: (channel, input) => {
        handlers.get(channel)?.(input)
      },
      on: (channel, listener) => {
        receivers.set(channel, listener)
      },
      boot: { host: boot?.host ?? { id: 'win32' }, language: boot?.language ?? 'de' }
    },
    emit: (channel, value) => receivers.get(channel)?.(value)
  }
}
