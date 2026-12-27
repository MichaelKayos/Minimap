/**
 * Routen des Hauptprozesses im Test, auf dem echten Router (`src/main/ipc/router.ts`,
 * testing/29): `register` meldet die Routen an wie der Zusammenbau, `call`
 * und `send` schicken eine Anfrage oder Nachricht wie aus einem Fenster. Die
 * Eingabe prüft der Router wie im Build; ein Ergebnis außerhalb des Vertrags
 * lässt `call` werfen (in Vitest wirft `checkOutgoing`). Eine Ablehnung mit
 * Art kommt als `Failed` zurück, wie die Oberfläche sie mit `remoteFailure` liest.
 */
import type * as v from 'valibot'
import { vi } from 'vitest'
import type { MessageEntry, OutputOf, RequestEntry } from '../../src/shared/contract/define'
import { Failed, remoteFailure } from '../../src/shared/failure'
import { createRouter, type Router } from '../../src/main/ipc/router'
import type { RouterIpc } from '../../src/main/ports/app-shell'
import type { Connection, WindowConnection } from '../../src/main/ports/connection'

type AnyRequest = RequestEntry<v.GenericSchema, unknown>
type AnyMessage = MessageEntry<v.GenericSchema>
type Listener<Sender> = (event: { sender: Sender }, ...args: unknown[]) => unknown

export interface RouteHarness<Sender extends Connection> {
  /** Eine Anfrage aus dem Fenster `sender`. Ohne Handler wirft es. */
  call<E extends AnyRequest>(entry: E, input: v.InferInput<E['input']>, sender: Sender): Promise<OutputOf<E>>
  /** Eine Nachricht aus dem Fenster `sender`. Ein Handler, der wirft, landet in `log` und `messageFailed`. */
  send<E extends AnyMessage>(entry: E, input: v.InferInput<E['input']>, sender: Sender): void
  /** Wie oft jeder Kanal angemeldet wurde. */
  readonly registered: ReadonlyMap<string, number>
  /** Das Protokoll des Routers: abgewiesene Eingaben, Fehler ohne Art. */
  readonly log: ReturnType<typeof vi.fn<(operation: string, error: unknown) => void>>
  /** Der Hinweis an das Fenster, wenn ein Handler einer Nachricht scheitert. */
  readonly messageFailed: ReturnType<typeof vi.fn<(sender: Sender, error: unknown) => void>>
}

/**
 * Meldet mit `register` Routen am echten Router an. Jeder Absender gilt als
 * Fenster der App; ohne Angabe ist er die Verbindung eines Fensters (architecture/112).
 */
export function routeHarness<Sender extends Connection = WindowConnection>(
  register: (router: Router<{ sender: Sender }>) => void
): RouteHarness<Sender> {
  const handlers = new Map<string, Listener<Sender>>()
  const listeners = new Map<string, Listener<Sender>>()
  const registered = new Map<string, number>()
  const count = (channel: string): void => void registered.set(channel, (registered.get(channel) ?? 0) + 1)
  const ipc: RouterIpc<{ sender: Sender }> = {
    handle: (channel, handler) => {
      count(channel)
      handlers.set(channel, handler)
    },
    removeHandler: (channel) => void handlers.delete(channel),
    on: (channel, listener) => {
      count(channel)
      listeners.set(channel, listener)
    },
    removeListener: (channel) => void listeners.delete(channel)
  }
  const log = vi.fn<(operation: string, error: unknown) => void>()
  const messageFailed = vi.fn<(sender: Sender, error: unknown) => void>()
  register(createRouter(ipc, () => true, log, messageFailed))

  /** Wie `ipcRenderer`: Ohne Eingabe kommt kein Argument an. */
  const args = (input: unknown): unknown[] => (input === undefined ? [] : [input])
  const known = (map: Map<string, Listener<Sender>>, channel: string): Listener<Sender> => {
    const found = map.get(channel)
    if (!found) throw new Error(`Kein Handler für ${channel}.`)
    return found
  }

  return {
    async call(entry, input, sender) {
      const handler = known(handlers, entry.channel)
      try {
        return (await handler({ sender }, ...args(input))) as OutputOf<typeof entry>
      } catch (error) {
        const failure = remoteFailure(error)
        throw failure ? new Failed(failure) : error
      }
    },
    send(entry, input, sender) {
      known(listeners, entry.channel)({ sender }, ...args(input))
    },
    registered,
    log,
    messageFailed
  }
}
