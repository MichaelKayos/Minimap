/**
 * Ein `Transport` (`src/shared/contract/client.ts`) ohne Hauptprozess und ohne
 * Vitest, damit `createApi` auch dort läuft, wo es kein `vi` gibt (Browser).
 * Er kennt genau die Einträge des Vertrags (und die, die ein Aufrufer in
 * `entries` dazugibt): `answer(eintrag, fn)` beantwortet Anfragen und
 * Nachrichten mit den Typen des Eintrags, `emit(eintrag, wert)` löst ein
 * Ereignis aus. Ein Kanal ohne Eintrag wirft, eine Eingabe wird mit
 * `entry.input` geprüft und abgewiesen wie im Router, und Eingaben, Ergebnisse
 * und Ereignisse laufen durch `structuredClone`, damit Tests keine
 * Objektidentität über die Grenze tragen. Die Zusagen am Typ `Transport` hält
 * er wie der Electron-Transport: Handler laufen in der Reihenfolge der
 * Aufrufe, ein Fehler eines Handlers kommt markiert an wie hinter dem Router.
 * Ergebnisse und Ereignisse prüft er gegen `entry.output` und `entry.value`
 * (docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md): Ein Ergebnis, das
 * nicht passt, lehnt die Anfrage ab, ein Ereignis, das nicht passt, wirft bei
 * `emit`.
 */
import * as v from 'valibot'
import { contract } from '../../src/shared/contract'
import { leaveRequested } from '../../src/shared/contract/app'
import type { Transport } from '../../src/shared/contract/client'
import { terminalData, terminalReadScreen } from '../../src/shared/contract/terminal'
import { outgoingProblem, type EventEntry, type MessageEntry, type RequestEntry, type ValueOf } from '../../src/shared/contract/define'
import { ipcError } from '../../src/shared/failure'
import type { HostInfo } from '../../src/shared/host'
import type { Language } from '../../src/shared/i18n'

type AnyRequest = RequestEntry<v.GenericSchema, unknown>
type AnyMessage = MessageEntry<v.GenericSchema>
type AnyEvent = EventEntry<unknown>
export type FakeEntry = AnyRequest | AnyMessage | AnyEvent

/** Die Einträge des Vertrags, flach, dazu die drei Ereignisse, die `createApi` anmeldet und die noch außerhalb von `contract` stehen. */
function contractEntries(): FakeEntry[] {
  return [...Object.values(contract).flatMap((section) => Object.values<FakeEntry>(section)), terminalData, terminalReadScreen, leaveRequested]
}

/** Der Handler zu einem Eintrag: Eingabe nach dem Schema, Ergebnis nur bei einer Anfrage. */
type Handler<E> =
  E extends RequestEntry<infer In, infer Out>
    ? (input: v.InferOutput<In>) => Out | Promise<Out>
    : E extends MessageEntry<infer In>
      ? (input: v.InferOutput<In>) => void
      : never

export interface FakeTransport {
  readonly transport: Transport
  /** Beantwortet eine Anfrage oder nimmt eine Nachricht an; darf jederzeit ersetzt werden. */
  answer<E extends AnyRequest | AnyMessage>(entry: E, handler: Handler<E>): void
  /** Meldet ein Ereignis an den Empfänger, den `createApi` angemeldet hat. */
  emit<E extends AnyEvent>(entry: E, value: ValueOf<E>): void
  /** Wie `answer` für einen Kanal, dessen Eintrag nur der Name verrät; ein unbekannter Kanal wirft. */
  answerChannel(channel: string, handler: (input: unknown) => unknown): void
  /** Wie `emit` für einen Kanal; ein unbekannter Kanal wirft. */
  emitChannel(channel: string, value: unknown): void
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
  /** Einträge außer denen des Vertrags, etwa Ereignisse, die noch nicht darin stehen. */
  entries?: readonly FakeEntry[]
}

export function createFakeTransport(options: FakeTransportOptions = {}): FakeTransport {
  const known = new Map<string, FakeEntry>()
  for (const entry of [...contractEntries(), ...(options.entries ?? [])]) known.set(entry.channel, entry)
  const handlers = new Map<string, (input: unknown) => unknown>()
  const receivers = new Map<string, (value: unknown) => void>()

  const entryOf = (channel: string): FakeEntry => {
    const entry = known.get(channel)
    if (!entry) throw new Error(`Der Vertrag kennt den Kanal ${channel} nicht.`)
    return entry
  }
  /** Wie der Router: Die Eingabe muss zum Schema passen, sonst wird sie abgewiesen. */
  const admit = (channel: string, input: unknown): unknown => {
    const entry = entryOf(channel)
    if (entry.kind === 'event') throw new Error(`${channel} ist ein Ereignis, keine Anfrage und keine Nachricht.`)
    const result = v.safeParse(entry.input, structuredClone(input))
    if (!result.success) {
      const issues = result.issues.map((item) => `${v.getDotPath(item) ?? 'Eingabe'}: erwartet ${item.expected ?? item.type}`)
      throw new Error(`Ungültige Eingabe für ${channel}: ${issues.join('; ')}`)
    }
    return result.output
  }
  const answerChannel = (channel: string, handler: (input: unknown) => unknown): void => {
    entryOf(channel)
    handlers.set(channel, handler)
  }
  /** Was der Hauptprozess schickt, muss zum Schema passen, sonst wirft es. */
  const checked = (entry: AnyRequest | AnyEvent, value: unknown): unknown => {
    const copy = structuredClone(value)
    const problem = outgoingProblem(entry, copy)
    if (problem) throw new Error(problem)
    return copy
  }
  const emitChannel = (channel: string, value: unknown): void => {
    const entry = entryOf(channel)
    if (entry.kind !== 'event') throw new Error(`${channel} ist kein Ereignis.`)
    const copy = checked(entry, value)
    receivers.get(channel)?.(copy)
  }

  return {
    answer: (entry: FakeEntry, handler: (input: never) => unknown) => answerChannel(entry.channel, handler as (input: unknown) => unknown),
    emit: (entry, value) => emitChannel(entry.channel, value),
    answerChannel,
    emitChannel,
    transport: {
      invoke: (channel, input) => {
        // Der Handler läuft gleich, damit Anfragen und Nachrichten in der Reihenfolge der Aufrufe ankommen.
        try {
          const admitted = admit(channel, input)
          const entry = entryOf(channel)
          const handler = handlers.get(channel)
          // Ohne Handler kommt `undefined`, ungeprüft: Ein Test beantwortet nur, was er braucht.
          if (!handler) return Promise.resolve(undefined)
          return Promise.resolve(handler(admitted)).then(
            (value) => {
              try {
                return entry.kind === 'request' ? checked(entry, value) : structuredClone(value)
              } catch (error) {
                throw ipcError(error)
              }
            },
            (error: unknown) => {
              throw ipcError(error)
            }
          )
        } catch (error) {
          return Promise.reject(ipcError(error))
        }
      },
      send: (channel, input) => {
        const admitted = admit(channel, input)
        handlers.get(channel)?.(admitted)
      },
      on: (channel, listener) => {
        entryOf(channel)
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
    }
  }
}
