/**
 * Eine typisierte Fake-API für Tests der Oberfläche, abgeleitet aus dem Vertrag
 * wie `apiOf` in `src/shared/contract/client.ts`: Anfragen geben ein `Promise` zurück
 * (ohne Vorgabe mit `undefined`), Nachrichten nichts; beides sind `vi.fn()`.
 * Ereignisse löst `emit('<bereich>.<ereignis>', wert)` aus, je Session
 * `emitFor('terminal.data', sessionId, wert)`. Antworten gibt ein Test mit
 * `answer(eintrag, fn)`: Sie laufen durch den Fake-Transport und werden gegen
 * das Schema des Eintrags geprüft; ein Ergebnis, das nicht passt, lehnt die
 * Anfrage ab (technik/171). `mockResolvedValue` an einer Funktion umgeht das.
 *
 * Im Projekt `dom` ersetzt `tests/unit/api-module.ts` das Modul `app/api`; je
 * Test gilt eine frische Fake-API (`tests/unit/setup-dom.ts`), die der Test mit
 * `fakeApi()` bekommt.
 */
import { vi, type Mock } from 'vitest'
import { contract, type MinimapApi } from '../../src/shared/contract'
import { createApi } from '../../src/shared/contract/client'
import { createFakeTransport, type FakeTransport } from '../support/fake-transport'
import type { EventEntry } from '../../src/shared/contract/define'
import type { HostInfo } from '../../src/shared/host'
import type { Language } from '../../src/shared/i18n'
import type { TerminalData, TerminalExit, TerminalScreenRequest } from '../../src/shared/terminal'

type Section = keyof typeof contract
type Contract = typeof contract

/** Die Ereignisse eines Bereichs, ohne `on`: `'sessions.changed'`. */
type EventName = {
  [S in Section]: {
    [K in keyof Contract[S] & string]: Contract[S][K] extends EventEntry<unknown> ? `${S}.${K}` : never
  }[keyof Contract[S] & string]
}[Section]

type EventValue<N extends EventName> = N extends `${infer S extends Section}.${infer K}`
  ? K extends keyof Contract[S]
    ? Contract[S][K] extends EventEntry<infer T>
      ? T
      : never
    : never
  : never

/** Ereignisse, die das Preload-Skript je Session zuordnet, mit ihrem Wert. */
interface SessionEvents {
  'terminal.data': TerminalData
  'terminal.exit': TerminalExit
  'terminal.readScreen': TerminalScreenRequest
}
type SessionEvent = keyof SessionEvents

/** Jede Funktion der API als `Mock` mit ihrer Signatur. */
type Mocked<T> = {
  -readonly [K in keyof T]: T[K] extends (...args: infer A) => infer R ? Mock<(...args: A) => R> : Mocked<T[K]>
}

export type FakeApi = Mocked<Omit<MinimapApi, 'host' | 'language'>> & {
  host: HostInfo
  language: Language
  /** Meldet ein Ereignis des Hauptprozesses an alle Anmeldungen. */
  emit<N extends EventName>(name: N, value: EventValue<N>): void
  /** Meldet ein Ereignis je Session (`terminal.onData` und Verwandte). */
  emitFor<N extends SessionEvent>(name: N, sessionId: string, value: SessionEvents[N]): void
  /** Wie viele Anmeldungen ein Ereignis gerade hat. */
  listeners(name: EventName | SessionEvent): number
  /**
   * Beantwortet eine Anfrage oder nimmt eine Nachricht an, wie der Hauptprozess:
   * Eingabe und Ergebnis prüft der Fake-Transport gegen den Vertrag. Die Funktion
   * der API bleibt ein `vi.fn()`, Aufrufe lassen sich weiter zählen.
   */
  answer: FakeTransport['answer']
}

/** Teile der API, die ein Test vorgibt: je Bereich einzelne Funktionen. */
export type FakeApiOverrides = {
  host?: HostInfo
  language?: Language
} & {
  [S in Section]?: Partial<MinimapApi[S]>
} & { pathOfFile?: MinimapApi['pathOfFile'] }

export function createFakeApi(overrides: FakeApiOverrides = {}): FakeApi {
  const fake = createFakeTransport()
  const real = createApi(fake.transport)

  // Anmeldungen zählt die Hülle: `createApi` meldet sich je Kanal nur einmal beim Transport an.
  const counts = new Map<string, number>()
  // Wie im Preload-Skript gilt je Session nur die letzte Anmeldung.
  const sessions = new Map<string, Map<string, object>>()

  const api: Record<string, unknown> = {}
  for (const [section, entries] of Object.entries(real)) {
    if (section === 'host' || section === 'language') api[section] = entries
    // `ready` und `onListenerError` stehen ohne Bereich.
    else if (typeof entries === 'function') api[section] = vi.fn(entries)
    else api[section] = mockSection(section, entries as Record<string, unknown>, counts, sessions)
  }
  api['pathOfFile'] = vi.fn(() => '')
  applyOverrides(api, overrides)

  api['emit'] = (name: string, value: unknown) => fake.emitChannel(channelOf(name), value)
  api['emitFor'] = (name: string, sessionId: string, value: SessionEvents[SessionEvent]) =>
    fake.emitChannel(channelOf(name), { ...value, sessionId })
  api['listeners'] = (name: string) => counts.get(name) ?? sessions.get(name)?.size ?? 0
  api['answer'] = fake.answer

  return api as unknown as FakeApi
}

/** Der Kanal zu `'<bereich>.<ereignis>'`. */
function channelOf(name: string): string {
  const [section, key] = name.split('.')
  const entry = (contract as Record<string, Record<string, { channel: string }> | undefined>)[section ?? '']?.[
    key ?? ''
  ]
  if (!entry) throw new Error(`Unbekanntes Ereignis ${name}`)
  return entry.channel
}

/** Der Name, unter dem `emit` und `listeners` ein `on…` der API kennen. */
const eventNames: Record<string, string> = {
  'terminal.onData': 'terminal.data',
  'terminal.onSessionExit': 'terminal.exit',
  'terminal.onReadScreen': 'terminal.readScreen',
  'app.onLeaveRequested': 'app.leaveRequested'
}
const sessionEvents = new Set(['terminal.data', 'terminal.exit', 'terminal.readScreen'])

/** Jede Funktion eines Bereichs wird zu `vi.fn` um die echte; `on…` zählt dazu die Anmeldungen. */
function mockSection(
  section: string,
  entries: Record<string, unknown>,
  counts: Map<string, number>,
  sessions: Map<string, Map<string, object>>
): Record<string, unknown> {
  const part: Record<string, unknown> = {}
  for (const [key, fn] of Object.entries(entries)) {
    if (typeof fn !== 'function') continue
    const original = fn as (...args: unknown[]) => unknown
    if (!key.startsWith('on')) {
      part[key] = vi.fn(original)
      continue
    }
    const name = eventNames[`${section}.${key}`] ?? `${section}.${key[2]?.toLowerCase()}${key.slice(3)}`
    if (sessionEvents.has(name)) {
      part[key] = vi.fn((sessionId: string, listener: unknown) => {
        const off = original(sessionId, listener) as () => void
        const map = sessions.get(name) ?? new Map<string, object>()
        sessions.set(name, map)
        const token = {}
        map.set(sessionId, token)
        return () => {
          if (map.get(sessionId) === token) map.delete(sessionId)
          off()
        }
      })
    } else {
      part[key] = vi.fn((listener: unknown) => {
        const off = original(listener) as () => void
        counts.set(name, (counts.get(name) ?? 0) + 1)
        let active = true
        return () => {
          if (active) counts.set(name, (counts.get(name) ?? 1) - 1)
          active = false
          off()
        }
      })
    }
  }
  return part
}

/** Vorgaben des Tests: Funktionen werden zu `vi.fn` mit dieser Umsetzung. */
function applyOverrides(api: Record<string, unknown>, overrides: FakeApiOverrides): void {
  for (const [key, value] of Object.entries(overrides)) {
    if (typeof value === 'function') api[key] = vi.fn(value)
    else if (value === null || typeof value !== 'object' || key === 'host') api[key] = value
    else {
      const part = api[key] as Record<string, unknown>
      for (const [name, fn] of Object.entries(value)) part[name] = typeof fn === 'function' ? vi.fn(fn) : fn
    }
  }
}
