/**
 * Eine typisierte Fake-API für Tests der Oberfläche, abgeleitet aus dem Vertrag
 * wie `apiOf` in `src/shared/contract/client.ts`: Anfragen geben ein `Promise` zurück
 * (ohne Vorgabe mit `undefined`), Nachrichten nichts; beides sind `vi.fn()`.
 * Ereignisse löst `emit('<bereich>.<ereignis>', wert)` aus, je Session
 * `emitFor('terminal.data', sessionId, wert)`.
 *
 * Im Projekt `dom` ersetzt `tests/unit/api-module.ts` das Modul `app/api`; je
 * Test gilt eine frische Fake-API (`tests/unit/setup-dom.ts`), die der Test mit
 * `fakeApi()` bekommt.
 */
import { vi, type Mock } from 'vitest'
import { contract, type MinimapApi } from '../../src/shared/contract'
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
}

/** Teile der API, die ein Test vorgibt: je Bereich einzelne Funktionen. */
export type FakeApiOverrides = {
  host?: HostInfo
  language?: Language
} & {
  [S in Section]?: Partial<MinimapApi[S]>
} & { pathOfFile?: MinimapApi['pathOfFile'] }

export function createFakeApi(overrides: FakeApiOverrides = {}): FakeApi {
  const listeners = new Map<string, Set<(value: unknown) => void>>()
  const bySession = new Map<string, Map<string, (value: unknown) => void>>()

  const listen = (name: string) => (listener: (value: unknown) => void) => {
    const set = listeners.get(name) ?? new Set()
    listeners.set(name, set)
    set.add(listener)
    return () => set.delete(listener)
  }

  // Wie im Preload-Skript gilt je Session nur die letzte Anmeldung.
  const listenFor = (name: string) => (sessionId: string, listener: (value: unknown) => void) => {
    const map = bySession.get(name) ?? new Map<string, (value: unknown) => void>()
    bySession.set(name, map)
    map.set(sessionId, listener)
    return () => {
      if (map.get(sessionId) === listener) map.delete(sessionId)
    }
  }

  const api: Record<string, unknown> = {}
  for (const [section, entries] of Object.entries(contract)) api[section] = fakeSection(section, entries, listen)

  // Die Sonderfälle der Preload (`src/preload/index.ts`).
  const terminal = api.terminal as Record<string, unknown>
  terminal.onData = vi.fn(listenFor('terminal.data'))
  terminal.onSessionExit = vi.fn(listenFor('terminal.exit'))
  terminal.onReadScreen = vi.fn(listenFor('terminal.readScreen'))
  ;(api.app as Record<string, unknown>).onLeaveRequested = vi.fn(listen('app.leaveRequested'))
  api.pathOfFile = vi.fn(() => '')
  api.host = { id: 'win32' } satisfies HostInfo
  api.language = 'de' satisfies Language
  applyOverrides(api, overrides)

  api.emit = (name: string, value: unknown) => {
    for (const listener of [...(listeners.get(name) ?? [])]) listener(value)
  }
  api.emitFor = (name: string, sessionId: string, value: unknown) => {
    bySession.get(name)?.get(sessionId)?.(value)
  }
  api.listeners = (name: string) => listeners.get(name)?.size ?? bySession.get(name)?.size ?? 0

  return api as unknown as FakeApi
}

type Listen = (name: string) => (listener: (value: unknown) => void) => () => void

/** Ein Bereich wie `apiOf`: Anfragen, Nachrichten und `on…` je Ereignis. */
function fakeSection(section: string, entries: Record<string, { kind: string }>, listen: Listen): Record<string, unknown> {
  const part: Record<string, unknown> = {}
  for (const [name, entry] of Object.entries(entries)) {
    if (entry.kind === 'request') part[name] = vi.fn(() => Promise.resolve(undefined))
    else if (entry.kind === 'message') part[name] = vi.fn()
    else part[`on${name[0]?.toUpperCase()}${name.slice(1)}`] = vi.fn(listen(`${section}.${name}`))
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
