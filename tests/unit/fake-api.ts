/**
 * Eine typisierte Fake-API für Tests der Oberfläche, abgeleitet aus dem Vertrag
 * wie `apiOf` in `src/shared/contract/client.ts`: Anfragen geben ein `Promise` zurück
 * (ohne Vorgabe mit `undefined`), Nachrichten nichts; beides sind `vi.fn()`.
 * Ereignisse löst `emit('<bereich>.<ereignis>', wert)` aus, eines mit Schlüssel
 * (`event(…, { key })`) `emitFor('terminal.data', sessionId, wert)`. Antworten gibt ein Test mit
 * `answer(eintrag, fn)`: Sie laufen durch den Fake-Transport und werden gegen
 * das Schema des Eintrags geprüft; ein Ergebnis, das nicht passt, lehnt die
 * Anfrage ab (testing/29). `mockResolvedValue` an einer Funktion umgeht das.
 *
 * Im Projekt `dom` ersetzt `tests/unit/api-module.ts` das Modul `app/api`; je
 * Test gilt eine frische Fake-API (`tests/unit/setup-dom.ts`), die der Test mit
 * `fakeApi()` bekommt.
 */
import { vi, type Mock } from 'vitest'
import { contract, type MinimapApi } from '../../src/shared/contract'
import { createApi } from '../../src/shared/contract/client'
import type { CoreEventName, PayloadOf } from '../../src/shared/contract/events'
import { createFakeTransport, type FakeTransport } from '../support/fake-transport'
import { fakeStreams, type FakeStreams } from '../support/fake-streams'
import { pluginDefaults } from '../web/plugin-samples'
import { nameOf, type Entry, type EventEntry } from '../../src/shared/contract/define'
import type { HostInfo } from '../../src/shared/host'
import type { Language } from '../../src/shared/i18n'
import { settingDefaults, type SettingValues } from '../../src/shared/settings'
import { targets } from '../../src/shared/provider-settings'
import { models, efforts } from '../../src/shared/new-session'
import { emptyCostData } from '../fakes/cost-data'
import { PROMPT_CATALOGUE } from '../../src/shared/prompts/catalogue'
import { promptTextViews } from '../../src/shared/prompts/prompt-file'
import { previewCall } from '../../src/shared/cli-calls/preview'

/** Die Bereiche mit Einträgen je Name; `events` ist `events.on` (erweiterungen/14). */
type Section = Exclude<keyof typeof contract, 'events'>
type Contract = typeof contract

/** Die Ereignisse eines Bereichs, ohne `on`: `'sessions.changed'`; `Keyed` wählt die mit oder ohne Schlüssel. */
type EventName<Keyed extends boolean = boolean> = {
  [S in Section]: {
    [K in keyof Contract[S] & string]: Contract[S][K] extends EventEntry<unknown>
      ? (Contract[S][K]['key'] extends string ? true : false) extends Keyed
        ? `${S}.${K}`
        : never
      : never
  }[keyof Contract[S] & string]
}[Section]

type EventValue<N extends EventName> = N extends `${infer S extends Section}.${infer K}`
  ? K extends keyof Contract[S]
    ? Contract[S][K] extends EventEntry<infer T>
      ? T
      : never
    : never
  : never

/** Jede Funktion der API als `Mock` mit ihrer Signatur. */
type Mocked<T> = {
  -readonly [K in keyof T]: T[K] extends (...args: infer A) => infer R ? Mock<(...args: A) => R> : Mocked<T[K]>
}

export type FakeApi = Mocked<Omit<MinimapApi, 'host' | 'language'>> & {
  /** In isolierten Fenstertests liefert der Einstellungsspiegel den bisherigen Stand. */
  pluginSwitches?: () => SettingValues['pluginSwitches']
  host: HostInfo
  language: Language
  /** Meldet ein Ereignis des Katalogs an `events.on`, mit Hülle (`id` fortlaufend, `at` 0). */
  emitEvent<N extends CoreEventName>(name: N, payload: PayloadOf<N>): void
  /** Meldet ein Ereignis des Hauptprozesses an alle Anmeldungen. */
  emit<N extends EventName<false>>(name: N, value: EventValue<N>): void
  /** Meldet ein Ereignis mit Schlüssel (`terminal.onData` und Verwandte); das Feld des Schlüssels setzt es selbst. */
  emitFor<N extends EventName<true>>(name: N, key: string, value: EventValue<N>): void
  /**
   * Wie viele Anmeldungen ein Ereignis gerade hat; bei einem mit Schlüssel zählt je Schlüssel eine. Ein Ereignis des
   * Katalogs zählt die Anmeldungen über `events.on`.
   */
  listeners(name: EventName | CoreEventName): number
  /**
   * Beantwortet eine Anfrage oder nimmt eine Nachricht an, wie der Hauptprozess:
   * Eingabe und Ergebnis prüft der Fake-Transport gegen den Vertrag. Die Funktion
   * der API bleibt ein `vi.fn()`, Aufrufe lassen sich weiter zählen.
   */
  answer: FakeTransport['answer']
  /** Die Ströme des Katalogs: ihr Stand und ihre Änderungen (`tests/support/fake-streams.ts`). */
  streams: FakeStreams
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
  // Ohne Vorgabe abonniert der Kern jeden Namen des Katalogs (architecture/123).
  fake.answer(contract.events.subscribe, () => ({ refused: [] }))
  // Die Einstellungen liest fast jedes Fenster; ohne Vorgabe des Tests gelten die Vorgaben der Liste.
  fake.answer(contract.workflow.beginAssignment, () => true)
  fake.answer(contract.workflow.returnHistory, () => ({ entries: [] }))
  fake.answer(contract.native.overview, () => ({ revision: 0, sessions: [] }))
  fake.answer(contract.settings.all, settingDefaults)
  fake.answer(contract.settings.standing, () => ({ unreadable: [], secrets: { moved: true } }))
  fake.answer(contract.settings.saveServers, () => ({ ok: true }))
  // Die CLI-Aufrufe ohne Abweichungen (cli-aufrufe/10): der Teil „Aufruf“ der Einstellungen liest sie beim Öffnen.
  fake.answer(contract.cliCalls.preview, ({ path }) => {
    const preview = previewCall(path, {})
    if ('reason' in preview) return preview
    return { preview: JSON.parse(JSON.stringify(preview)), overrides: {}, profiles: [], variables: [] }
  })
  fake.answer(contract.cliCalls.safeMode, () => ({ state: 'off' }))
  fake.answer(contract.cliCalls.program, () => ({ reason: 'program-missing', chosen: false }))
  // Die Prompttexte ohne Abweichungen (cli-aufrufe/22): der Dokument-Prüfprompt holt sie beim Öffnen.
  fake.answer(contract.prompts.texts, () => ({ language: 'de', texts: promptTextViews(PROMPT_CATALOGUE, {}) }))
  fake.answer(contract.providers.preferences, () => ({
    value: {
      primary: targets.background,
      folder: null,
      last: null,
      remember: false,
      disabled: [],
      file: null,
      policy: null
    }
  }))
  fake.answer(contract.providers.quotaIds, () => [])
  // Nur das erste Konto, ohne eigene Zeile (mehrere-konten/09).
  fake.answer(contract.accounts.list, () => [])
  fake.answer(contract.accounts.loginOptions, () => ({ methods: ['subscription', 'console'], signOut: true }))
  fake.answer(contract.providers.targets, () => [targets.background, targets.chat, targets.gemini])
  fake.answer(contract.providers.offer, (target) => ({
    value: {
      target,
      state: 'ready',
      actions: ['start'],
      options: {
        models: (target.instanceId === 'gemini' ? ['gemini-4-neon-high', 'gemini-test-dynamic'] : models).map((id) => ({
          id,
          efforts: [...efforts],
          defaultEffort: null
        })),
        profiles: []
      }
    }
  }))
  // Die Suche lädt beim Öffnen, was zuletzt verwendet wurde (suche/05); ohne Vorgabe ist nichts gemerkt.
  fake.answer(contract.recent.list, () => [])
  // Arbeitsstände (M15, Ticket 53): Die Seitenleiste lädt die Liste, sobald ihr Bereich zu sehen ist.
  fake.answer(contract.workContexts.list, () => ({ value: [] }))
  // Die Probe-Erweiterung ersetzt alle Kern-Erweiterungen, dann fehlt auch der PR-Kanal.
  fake.answer(contract.projectMap.plans, () => ({ plans: [] }))
  const streams = fakeStreams(fake)
  streams.stream('board.watch-map', () => ({ nodes: [], folded: {} }))
  // Ein Entwurf, den ein Test nebenbei sichert, gilt als gesichert: Sonst lehnte `save` nach dem Test unbehandelt ab.
  fake.answer(contract.workContexts.saveDraft, ({ draft }) => ({ value: { ...draft, saved: 0 } }))
  fake.answer(contract.environments.recent, () => [])
  // Ohne Vorgabe ist nach dem Start keine Sandbox verwaist (sandbox-projekt/06).
  fake.answer(contract.sandbox.orphans, () => [])
  // Ohne Vorgabe zieht keine Sandbox um (sandbox-projekt/09).
  fake.answer(contract.sandbox.moving, () => [])
  // Ohne Vorgabe gibt es keine Nutzer-Erweiterungen (erweiterungen/10).
  fake.answer(contract.userExtensions.list, () => [])
  // Ohne Vorgabe hat noch kein Kern-Hauptteil seinen Zustand gemeldet.
  fake.answer(contract.app.pluginLifecycle, () => [])
  fake.answer(contract.updates.state, () => ({ status: 'off' }))
  // Ohne Vorgabe schlug der Start keiner Kern-Erweiterung fehl (erweiterungen/07).
  fake.answer(contract.app.pluginFailures, () => [])
  // Kein abgesicherter Start (erweiterungen/12).
  fake.answer(contract.userExtensions.mode, () => ({ safeMode: false, announce: false }))
  // Entwicklermodus aus, ohne Entwicklungsordner (erweiterungen/13).
  // Der MCP-Endpunkt ab Werk: aus, ohne Clients und Aufrufe (mcp-server/07); der Token in der Form des Vertrags.
  fake.answer(contract.mcpEndpoint.state, () => ({ state: 'off' }))
  fake.answer(contract.mcpEndpoint.monitor, () => ({
    clients: [],
    servers: {
      extensions: { mounted: false, tools: [], callCount: 0, calls: [] },
      inbox: { mounted: false, tools: [], callCount: 0, calls: [] },
      minimap: { mounted: false, tools: [], callCount: 0, calls: [] }
    }
  }))
  fake.answer(contract.mcpEndpoint.token, () => ({ token: `mm_${'A'.repeat(43)}` }))
  // Die Einrichtung im Projekt ohne offenen Ordner (mcp-server/08); Tests mit Ordner antworten selbst.
  fake.answer(contract.mcpProject.status, () => ({ reason: 'folder-not-open' }))
  // Kein Zugriff der Agenten-API (agenten-zugriff/17): Statusleiste und Stapel bleiben leer.
  fake.answer(contract.agentAccess.list, () => ({ grants: [], requests: [] }))
  fake.answer(contract.agentAccess.preGrants, () => [])
  fake.answer(contract.grantJournal.page, () => ({
    ok: true,
    value: { entries: [], more: false, unreadable: 0, newer: false, pending: 0 }
  }))
  // Keine benannten Client-Tokens (agenten-zugriff/15): die Liste in den Einstellungen bleibt leer.
  fake.answer(contract.clientTokens.list, () => [])
  // Die Antworten der Kern-Erweiterungen, je eine Datei unter `tests/web/plugins/` (erweiterungen/05).
  pluginDefaults(fake)
  // Die Ansicht „Kosten“ (kosten/06): ein Ordner ohne Sessions; Speichern als CSV bricht ab.
  fake.answer(contract.costs.snapshot, () => emptyCostData())
  fake.answer(contract.costs.exportCsv, () => ({ kind: 'cancelled' }))
  fake.answer(contract.costs.saveTeamSnapshot, () => ({ kind: 'saved', file: '.minimap/usage/rechner.json' }))
  fake.answer(contract.costs.machineLabel, () => ({ label: 'Rechner' }))
  fake.answer(contract.costs.renameMachine, ({ label }) => ({ kind: 'saved', label: label.trim() }))
  // „Preise konfigurieren“ (kosten/08): keine eigenen Preise; Übernehmen gelingt.
  fake.answer(contract.costs.prices, () => emptyCostData().prices)
  fake.answer(contract.costs.setPrices, () => ({ kind: 'saved' }))
  fake.answer(contract.preview.reviewNotes, () => ({ notes: [], invalid: 0 }))
  fake.answer(contract.preview.readMarkdownDraft, () => ({ draft: null }))
  fake.answer(contract.preview.writeMarkdownDraft, ({ draft }) => ({ revision: draft ? 'test' : null }))
  const real = createApi(fake.transport)

  // Anmeldungen zählt die Hülle: `createApi` meldet sich je Kanal nur einmal beim Transport an.
  const counts = new Map<string, number>()
  // Wie im Preload-Skript gilt je Schlüssel nur die letzte Anmeldung.
  const keyed = new Map<string, Map<string, object>>()

  const api: Record<string, unknown> = {
    host: real.host,
    language: real.language,
    onListenerError: vi.fn(real.onListenerError),
    pathOfFile: vi.fn(() => '')
  }
  api['events'] = {
    on: vi.fn((name: CoreEventName, handler: never, options?: never) => {
      counts.set(name, (counts.get(name) ?? 0) + 1)
      const off = real.events.on(name, handler, options)
      let active = true
      return () => {
        if (active) counts.set(name, (counts.get(name) ?? 1) - 1)
        active = false
        off()
      }
    })
  }
  for (const [section, entries] of Object.entries(contract)) {
    if (section === 'events') continue
    const part = real[section as Section] as Record<string, (...args: never[]) => unknown>
    api[section] = mockSection(section, entries, part, counts, keyed)
  }
  applyOverrides(api, overrides)

  api['emit'] = (name: string, value: unknown) => fake.emitChannel(entryOf(name).channel, value)
  api['emitFor'] = (name: string, key: string, value: object) => {
    const entry = entryOf(name)
    fake.emitChannel(entry.channel, { ...value, [entry.key ?? '']: key })
  }
  let eventCount = 0
  api['emitEvent'] = (name: CoreEventName, payload: unknown) =>
    fake.emitChannel(name, { name, id: `test:${++eventCount}`, at: 0, payload })
  api['listeners'] = (name: string) => (counts.get(name) ?? 0) + (keyed.get(name)?.size ?? 0)
  api['answer'] = fake.answer
  api['streams'] = streams

  const result = api as unknown as FakeApi
  fake.answer(contract.app.switchPlugin, ({ id, action }) => {
    const value = { ...result.pluginSwitches?.(), [id]: action === 'disable' ? ('off' as const) : ('on' as const) }
    fake.emit(contract.settings.changed, { key: 'pluginSwitches', value })
    return true
  })
  return result
}

/** Der Eintrag eines Ereignisses zu `'<bereich>.<ereignis>'`. */
function entryOf(name: string): EventEntry<unknown> {
  const [section, key] = name.split('.')
  const entry = (contract as Record<string, Record<string, Entry> | undefined>)[section ?? '']?.[key ?? '']
  if (entry?.kind !== 'event') throw new Error(`Unbekanntes Ereignis ${name}`)
  return entry
}

/**
 * Jede Funktion eines Bereichs wird zu `vi.fn` um die echte, über die Einträge
 * des Vertrags; Anmeldungen an Ereignisse zählen dazu, je Schlüssel nur die letzte.
 */
function mockSection(
  section: string,
  entries: Record<string, Entry>,
  real: Record<string, (...args: never[]) => unknown>,
  counts: Map<string, number>,
  keyed: Map<string, Map<string, object>>
): Record<string, unknown> {
  const part: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(entries)) {
    const name = nameOf(key, entry)
    const original = real[name] as (...args: unknown[]) => unknown
    const eventName = `${section}.${key}`
    if (entry.kind !== 'event') part[name] = vi.fn(original)
    else if (entry.key === undefined) part[name] = vi.fn(counted(eventName, original, counts))
    else {
      const all = counted(eventName, original, counts)
      part[name] = vi.fn((value: string | ((event: unknown) => void), listener?: unknown) => {
        if (typeof value === 'function') return all(value)
        const off = original(value, listener) as () => void
        const map = keyed.get(eventName) ?? new Map<string, object>()
        keyed.set(eventName, map)
        const token = {}
        map.set(value, token)
        return () => {
          if (map.get(value) === token) map.delete(value)
          off()
        }
      })
    }
  }
  return part
}

/** Eine Anmeldung für alle Ereignisse eines Kanals, gezählt bis zum Abmelden. */
function counted(
  eventName: string,
  original: (...args: unknown[]) => unknown,
  counts: Map<string, number>
): (listener: unknown) => () => void {
  return (listener) => {
    const off = original(listener) as () => void
    counts.set(eventName, (counts.get(eventName) ?? 0) + 1)
    let active = true
    return () => {
      if (active) counts.set(eventName, (counts.get(eventName) ?? 1) - 1)
      active = false
      off()
    }
  }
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
