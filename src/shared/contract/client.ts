/**
 * Die Naht zwischen Oberfläche und Hauptprozess auf der Seite der Oberfläche:
 * `createApi` baut aus einem schmalen `Transport` das typisierte Objekt für
 * `window.minimap`. Der Transport kennt nur Kanäle und Werte, kein Electron.
 *
 * Je Ereigniskanal meldet sich `createApi` genau einmal beim Transport an und
 * verteilt selbst, synchron. Eine Anmeldung gilt darum sofort: „Erst abonnieren,
 * dann anfragen“ hängt nicht daran, dass der Transport synchron registriert.
 */
import type { GenericSchema } from 'valibot'
import type { HostInfo } from '../host'
import type { Language } from '../i18n'
import { leaveRequested } from './app'
import { bySession } from './by-session'
import type { ApiOf, EventEntry, MessageEntry, RequestEntry } from './define'
import { contract, type MinimapApi } from './index'
import { leaveListener } from './leave'
import { terminalData, terminalReadScreen } from './terminal'

/** Was die Oberfläche vom Weg zum Hauptprozess braucht. */
export interface Transport {
  /** Eine Anfrage mit genau einer Eingabe; ohne Eingabe `undefined`. */
  invoke(channel: string, input: unknown): Promise<unknown>
  /** Eine Nachricht mit genau einer Eingabe, ohne auf etwas zu warten. */
  send(channel: string, input: unknown): void
  /** Ein Empfänger für einen Ereigniskanal. `createApi` meldet je Kanal höchstens einen an. */
  on(channel: string, listener: (value: unknown) => void): void
  /** Was beim Laden des Fensters schon feststeht. */
  readonly boot: { readonly host: HostInfo; readonly language: Language }
}

/** Meldet einen Abonnenten für einen Ereigniskanal an und gibt das Abmelden zurück. */
export type Listen = (channel: string, listener: (value: unknown) => void) => () => void

/**
 * Verteilt die Ereignisse eines Transports an die Abonnenten. Den Transport
 * fragt sie je Kanal einmal, beim ersten Abonnenten.
 */
export function eventHub(transport: Pick<Transport, 'on'>): Listen {
  const channels = new Map<string, Set<(value: unknown) => void>>()

  function dispatch(subscribers: Set<(value: unknown) => void>, value: unknown): void {
    // Über eine Kopie: Wer sich während der Verteilung an- oder abmeldet,
    // ändert die laufende Runde nicht, außer dass Abgemeldete nichts mehr bekommen.
    for (const subscriber of [...subscribers]) {
      if (!subscribers.has(subscriber)) continue
      try {
        subscriber(value)
      } catch (error) {
        // Ein Abonnent, der wirft, hält die anderen nicht auf. Der Fehler geht
        // trotzdem nicht verloren.
        queueMicrotask(() => {
          throw error
        })
      }
    }
  }

  return (channel, listener) => {
    let subscribers = channels.get(channel)
    if (!subscribers) {
      const created = new Set<(value: unknown) => void>()
      channels.set(channel, created)
      transport.on(channel, (value) => dispatch(created, value))
      subscribers = created
    }
    // Je Anmeldung ein eigener Eintrag: Wer zweimal abonniert, bekommt es zweimal.
    const subscriber = (value: unknown): void => listener(value)
    const own = subscribers
    own.add(subscriber)
    return () => {
      own.delete(subscriber)
    }
  }
}

type Entry = RequestEntry<GenericSchema, unknown> | MessageEntry<GenericSchema> | EventEntry<unknown>

/** Ein Bereich des Vertrags als Objekt für `window.minimap`. */
export function apiOf<C extends Record<string, Entry>>(contract: C, transport: Transport, listen: Listen): ApiOf<C> {
  const api: Record<string, unknown> = {}
  for (const [name, entry] of Object.entries(contract)) {
    const { channel } = entry
    switch (entry.kind) {
      case 'request':
        api[name] = (input?: unknown) => transport.invoke(channel, input)
        break
      case 'message':
        api[name] = (input?: unknown) => transport.send(channel, input)
        break
      case 'event':
        api[`on${name[0]?.toUpperCase()}${name.slice(1)}`] = (listener: (value: unknown) => void) =>
          listen(channel, listener)
        break
    }
  }
  return api as ApiOf<C>
}

/** Alles von `window.minimap` außer dem, was nur das Preload-Skript kann. */
type ClientApi = Omit<MinimapApi, 'pathOfFile'>

export function createApi(transport: Transport): ClientApi {
  const listen = eventHub(transport)
  const of = <C extends Record<string, Entry>>(area: C): ApiOf<C> => apiOf(area, transport, listen)
  const app = of(contract.app)
  return {
    // Synchron lesbar: Das Terminal braucht beides schon beim Anlegen.
    host: transport.boot.host,
    language: transport.boot.language,
    app: {
      ...app,
      // Wer das Fenster schließen will, wartet auf die Antwort. Ist die Oberfläche
      // noch nicht so weit, hat sie nichts zu verlieren.
      onLeaveRequested: leaveListener(listen, leaveRequested.channel, (requestId) =>
        app.answerLeave({ requestId, allowed: true })
      )
    },
    environments: of(contract.environments),
    sessions: of(contract.sessions),
    newSession: of(contract.newSession),
    terminal: {
      ...of(contract.terminal),
      onData: bySession(listen, terminalData.channel),
      onSessionExit: bySession(listen, contract.terminal.exit.channel),
      onReadScreen: bySession(listen, terminalReadScreen.channel)
    },
    explorer: of(contract.explorer),
    preview: of(contract.preview),
    canvas: of(contract.canvas),
    search: of(contract.search),
    clipboard: of(contract.clipboard),
    go: of(contract.go),
    git: of(contract.git),
    workflow: of(contract.workflow),
    setup: of(contract.setup)
  }
}
