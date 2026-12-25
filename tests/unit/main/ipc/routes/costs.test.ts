import { jsonCosts } from '@src/main/adapters/app-data/cost-profile'
import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
/**
 * Die Routen der Ansicht „Kosten“ (kosten/06): Stand für den Ordner des
 * Fensters, Abo mit Sammelzeit (höchstens etwa ein Stand je Sekunde, nur bei
 * Änderung, ohne Abo kein Lesen) und „CSV exportieren“ über den
 * Speichern-Dialog mit geschlossener Menge von Ergebnissen.
 */
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Failed } from '@src/shared/failure'
import { costs } from '@src/shared/contract/costs'
import { ownPricesOf, type CostData } from '@src/shared/costs/cost-data'
import { readTeamSnapshot } from '@src/shared/costs/team-snapshot'
import { builtInPrices } from '@src/shared/costs/price-file'
import type { AbsolutePath } from '@src/shared/brands'
import type { Session } from '@src/shared/session'
import type { WorkflowSnapshot } from '@src/shared/workflow/model'
import { createPrices, type CostBookRead } from '@src/main/costs'
import { costRequestsOf, machineLabelsOf, type CostRequestNeeds } from '@src/main/ipc/routes/cost-requests-parts'
import { routeCosts } from '@src/main/ipc/routes/costs'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { COST_COLLECT_MS } from '@src/main/costs/cost-view'
import { memoryAppData } from '@tests/fakes/app-data'
import { dayBuckets, sessionUsage, sharedSession } from '@tests/fakes/cost-data'
import { fakePage, type FakePage } from '@tests/fakes/connection'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'
import { sid } from '@tests/fakes/session-id'
import { fakeSystemHost } from '@tests/unit/fake-system-host'
import { ticket } from '@tests/unit/builders'
import { routeHarness } from '@tests/support/route-harness'

const ROOT = '/repo' as AbsolutePath
const T1 = '.scratch/alpha/issues/01-a.md'

function setUp({
  environment = ROOT as AbsolutePath | null,
  files = memoryFiles({}) as CostRequestNeeds['files']
} = {}) {
  const watcher = fakeFileWatcher()
  const scopes = createConnectionScopes(vi.fn())
  const book: CostBookRead = {
    sessions: [sessionUsage('a', { own: dayBuckets('claude-x', ['2026-12-18', 100, 10]) })],
    links: {},
    book: 'stored',
    timeZone: 'UTC'
  }
  const refresh = vi.fn(async () => structuredClone(book))
  const noteLinks = vi.fn()
  const board: WorkflowSnapshot = {
    root: '.scratch',
    features: [],
    tickets: [ticket({ path: T1, feature: 'alpha', sessions: ['a'] })],
    unreadable: []
  }
  const listed: Session[] = [{ id: sid('a'), cwd: ROOT, lastActivity: 0, archived: false, status: 'running' }]
  let onListed: ((environment: AbsolutePath) => void) | undefined
  let onSnapshot: ((environment: AbsolutePath, ...rest: never[]) => void) | undefined
  const system = fakeSystemHost()
  const priceData = memoryAppData()
  const prices = createPrices({
    costProfile: jsonCosts(priceData.appData, 'posix'),
    log: { info: vi.fn(), warn: vi.fn() }
  })
  const parts: CostRequestNeeds = {
    costs: { book: { refresh, noteLinks } as never, prices, dispose: vi.fn() },
    board: {
      read: vi.fn(async () => board),
      watch: {
        onSnapshot: (listener) => {
          onSnapshot = listener
          return { dispose: () => void (onSnapshot = undefined) }
        }
      }
    },
    list: {
      environmentSessions: vi.fn(async () => listed),
      onListed: (listener) => {
        onListed = listener
        return { dispose: () => void (onListed = undefined) }
      }
    },
    costProfile: jsonCosts(memoryAppData().appData, 'posix'),
    boardConfig: jsonBoardConfig(memoryAppData().appData),
    files,
    watcher,
    platform: { id: 'linux', machineName: () => 'Luis-Laptop.local' },
    registry: { environmentOf: () => (environment ? { path: environment, name: 'repo' } : null) },
    scopes,
    system,
    log: { error: vi.fn() }
  }
  let disposeRoutes = () => {}
  const route = routeHarness((router) => {
    const routes = routeCosts(router, costRequestsOf(parts, machineLabelsOf(parts)), parts.registry)
    disposeRoutes = () => routes.dispose()
  })
  return {
    route,
    parts,
    book,
    refresh,
    noteLinks,
    listed,
    scopes,
    system,
    priceFiles: priceData.files,
    watcher,
    listedChanged: (where = ROOT) => onListed?.(where),
    boardChanged: (where = ROOT) => onSnapshot?.(where),
    listening: () => !!onListed && !!onSnapshot,
    dispose: () => disposeRoutes()
  }
}

const changes = (page: FakePage) => page.send.mock.calls.filter(([channel]) => channel === costs.changed.channel)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Stand der Ansicht „Kosten“', () => {
  it('liest für den Ordner des Fensters und merkt dem Kostenbuch die Zuordnung', async () => {
    const { route, refresh, noteLinks } = setUp()
    const data = await route.call(costs.snapshot, undefined, fakePage(1))
    expect(refresh).toHaveBeenCalledWith(ROOT)
    expect(data.assignment.tickets[T1]?.sessions).toEqual([sid('a')])
    expect(data.running).toEqual([sid('a')])
    expect(data.timeZone).toBe('UTC')
    expect(noteLinks).toHaveBeenCalledWith(ROOT, { a: { tickets: [T1], features: ['alpha'], epics: [] } })
  })

  it('zählt die Stände hoch, damit die Oberfläche den neueren nimmt', async () => {
    const { route } = setUp()
    const first = await route.call(costs.snapshot, undefined, fakePage(1))
    const second = await route.call(costs.snapshot, undefined, fakePage(1))
    expect(second.revision).toBeGreaterThan(first.revision)
  })

  it('lehnt ohne Ordner ab, als „gone“', async () => {
    const { route } = setUp({ environment: null })
    await expect(route.call(costs.snapshot, undefined, fakePage(1))).rejects.toBeInstanceOf(Failed)
  })

  it('liefert ohne lesbare Session-Liste und ohne Board trotzdem einen Stand, mit „Ohne Ticket“', async () => {
    const { route, parts } = setUp()
    vi.mocked(parts.list.environmentSessions).mockRejectedValue(new Error('weg'))
    vi.mocked(parts.board.read).mockRejectedValue(new Error('weg'))
    const data = await route.call(costs.snapshot, undefined, fakePage(1))
    expect(data.assignment.withoutTicket).toEqual([sid('a')])
    expect(data.names.sessions).toEqual({})
    expect(parts.log.error).toHaveBeenCalledTimes(2)
  })
})

describe('Abo der Ansicht „Kosten“', () => {
  it('hört erst mit der ersten Anfrage auf Liste und Board und liest ohne Abo nichts nach', async () => {
    const { route, refresh, listening, listedChanged } = setUp()
    expect(listening()).toBe(false)
    await route.call(costs.snapshot, undefined, fakePage(1))
    listedChanged()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('sammelt Meldungen eine Sekunde und liest dann einmal; derselbe Stand geht nicht noch einmal hinaus', async () => {
    const { route, refresh, listedChanged, boardChanged, book } = setUp()
    const page = fakePage(1)
    await route.call(costs.watch, undefined, page)
    listedChanged()
    boardChanged()
    listedChanged()
    await vi.advanceTimersByTimeAsync(COST_COLLECT_MS - 1)
    expect(refresh).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(changes(page)).toHaveLength(1)

    listedChanged()
    await vi.advanceTimersByTimeAsync(COST_COLLECT_MS)
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(changes(page)).toHaveLength(1)

    book.sessions = [sessionUsage('a', { own: dayBuckets('claude-x', ['2026-12-18', 200, 10]) })]
    listedChanged()
    await vi.advanceTimersByTimeAsync(COST_COLLECT_MS)
    const sent = changes(page).map(([, value]) => value as CostData)
    expect(sent).toHaveLength(2)
    expect(sent[1]!.revision).toBeGreaterThan(sent[0]!.revision)
    expect(sent[1]!.sessions[0]!.own[0]!.tokens.input).toBe(200)
  })

  it('ständige Meldungen ergeben höchstens etwa einen Stand je Sekunde', async () => {
    const { route, refresh, listedChanged } = setUp()
    await route.call(costs.watch, undefined, fakePage(1))
    for (let tick = 0; tick < 100; tick++) {
      listedChanged()
      await vi.advanceTimersByTimeAsync(100)
    }
    expect(refresh.mock.calls.length).toBeLessThanOrEqual(11)
    expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(9)
  })

  it('reagiert nur auf Meldungen der eigenen Umgebung', async () => {
    const { route, refresh, listedChanged } = setUp()
    await route.call(costs.watch, undefined, fakePage(1))
    listedChanged('/anderswo' as AbsolutePath)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('ein zweites Abo liest nicht doppelt; nach `unwatch` und mit dem Ende des Fensters nichts mehr', async () => {
    const { route, refresh, listedChanged, scopes } = setUp()
    const page = fakePage(1)
    const other = fakePage(2)
    await route.call(costs.watch, undefined, page)
    await route.call(costs.watch, undefined, page)
    await route.call(costs.watch, undefined, other)
    listedChanged()
    await vi.advanceTimersByTimeAsync(COST_COLLECT_MS)
    expect(refresh).toHaveBeenCalledTimes(2)

    route.send(costs.unwatch, undefined, page)
    scopes.endScopeOf(other)
    listedChanged()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('der Abbau meldet bei Liste und Board ab', async () => {
    const { route, listening, dispose } = setUp()
    await route.call(costs.watch, undefined, fakePage(1))
    expect(listening()).toBe(true)
    dispose()
    expect(listening()).toBe(false)
  })
})

describe('„CSV exportieren“', () => {
  const csv = { suggestedName: 'kosten-minimap', text: 'session,tokens\na,110\n' }

  it('fragt mit dem Speichern-Dialog über dem Fenster und schreibt den Text an den gewählten Ort', async () => {
    const { route, system } = setUp()
    const page = fakePage(1)
    system.dialog.chooseSaveFile.mockResolvedValue('/home/nutzer/kosten.csv')
    expect(await route.call(costs.exportCsv, csv, page)).toEqual({ kind: 'saved' })
    expect(system.dialog.chooseSaveFile).toHaveBeenCalledWith(page, {
      suggestedName: 'kosten-minimap.csv',
      extension: 'csv'
    })
    expect(system.dialog.writeChosenFile).toHaveBeenCalledWith('/home/nutzer/kosten.csv', csv.text)
  })

  it('abgebrochen schreibt nichts', async () => {
    const { route, system } = setUp()
    expect(await route.call(costs.exportCsv, csv, fakePage(1))).toEqual({ kind: 'cancelled' })
    expect(system.dialog.writeChosenFile).not.toHaveBeenCalled()
  })
})

describe('„Preise konfigurieren“ (kosten/08)', () => {
  const edit = {
    set: [{ model: 'claude-x', prices: { input: 1, output: 2, cacheWrite5m: 3, cacheWrite1h: 4, cacheRead: 0.5 } }],
    reset: []
  }

  it('liest die eigenen Preise mit Stand der eingebauten Tabelle', async () => {
    const { route } = setUp()
    expect(await route.call(costs.prices, undefined, fakePage(1))).toEqual(ownPricesOf(builtInPrices()))
  })

  it('schreibt nach prices.json, und offene Seiten rechnen mit dem neuen Preis', async () => {
    const { route, priceFiles } = setUp()
    const page = fakePage(1)
    await route.call(costs.watch, undefined, page)
    expect(await route.call(costs.setPrices, edit, fakePage(1))).toEqual({ kind: 'saved' })
    expect(priceFiles.get('prices.json')).toEqual({ models: { 'claude-x': edit.set[0]!.prices } })
    await vi.advanceTimersByTimeAsync(COST_COLLECT_MS)
    const sent = changes(page).map(([, value]) => value as CostData)
    expect(sent.at(-1)!.prices.own).toMatchObject([{ model: 'claude-x', own: true }])
    expect((await route.call(costs.prices, undefined, page)).own).toHaveLength(1)
  })

  it('ein ungültiger Eintrag schreibt nichts und meldet `invalid`; negative Preise weist der Vertrag ab', async () => {
    const { route, priceFiles } = setUp()
    const half = { set: [{ model: 'claude-x', prices: { input: 1 } }], reset: [] }
    expect(await route.call(costs.setPrices, half, fakePage(1))).toEqual({ kind: 'failed', reason: 'invalid' })
    expect(priceFiles.has('prices.json')).toBe(false)
    const negative = { set: [{ model: 'claude-x', prices: { input: -1 } }], reset: [] }
    await expect(route.call(costs.setPrices, negative, fakePage(1))).rejects.toThrow()
  })
})

describe('„Für das Team speichern“ (kosten/09)', () => {
  const USAGE = '.minimap/usage'
  /** Die Momentaufnahme eines anderen Rechners mit Session `x` am Ticket T1 und der eigenen Session `a`. */
  const colleague = () =>
    JSON.stringify({
      version: 1,
      machine: 'kollege',
      writtenAt: '2026-12-18T00:00:00Z',
      sessions: [
        sharedSession('x', { tickets: [{ feature: 'alpha', number: '01', name: '01-a' }] }),
        sharedSession('a')
      ]
    })

  it('schreibt nur auf die Anfrage die eigenen Sessions nach .minimap/usage/<Bezeichnung>.json', async () => {
    const files = memoryFiles({ [`${USAGE}/kollege.json`]: colleague() })
    const { route } = setUp({ files })
    const page = fakePage(1)
    await route.call(costs.snapshot, undefined, page)
    expect(files.contents().has(`${USAGE}/luis-laptop.json`)).toBe(false)
    const saved = await route.call(costs.saveTeamSnapshot, undefined, page)
    expect(saved).toEqual({ kind: 'saved', file: `${USAGE}/luis-laptop.json` })
    const written = readTeamSnapshot(new TextDecoder().decode(files.contents().get(`${USAGE}/luis-laptop.json`)))
    expect(written?.machine).toBe('Luis-Laptop')
    expect(written?.machineId).toEqual(expect.any(String))
    expect(written?.sessions.map(({ sessionId }) => sessionId)).toEqual([sid('a')])
    expect(written?.sessions[0]?.links.tickets).toEqual([{ feature: 'alpha', number: '01', name: '01-a' }])
  })

  it('nennt die Bezeichnung, vorgegeben der Hostname; nach „Bezeichnung ändern“ ersetzt das Speichern die alte Datei', async () => {
    const memory = memoryFiles({ [`${USAGE}/kollege.json`]: colleague() })
    // `memoryFiles` kennt `remove` nicht; hier genügt, die Datei wegzunehmen.
    const remove = async (_root: AbsolutePath, entry: string) =>
      (memory.contents() as Map<string, Uint8Array>).delete(entry)
        ? ('removed' as const)
        : { reason: 'missing' as const }
    const files = { ...memory, remove }
    const { route } = setUp({ files: files as CostRequestNeeds['files'] })
    const page = fakePage(1)
    expect(await route.call(costs.machineLabel, undefined, page)).toEqual({ label: 'Luis-Laptop' })
    expect(await route.call(costs.saveTeamSnapshot, undefined, page)).toMatchObject({ kind: 'saved' })
    expect(await route.call(costs.renameMachine, { label: ' Büro ' }, page)).toEqual({ kind: 'saved', label: 'Büro' })
    expect(await route.call(costs.renameMachine, { label: '' }, page)).toEqual({ kind: 'failed', reason: 'invalid' })
    expect(await route.call(costs.machineLabel, undefined, page)).toEqual({ label: 'Büro' })
    expect(await route.call(costs.saveTeamSnapshot, undefined, page)).toEqual({
      kind: 'saved',
      file: `${USAGE}/buro.json`
    })
    expect([...files.contents().keys()].filter((path) => path.startsWith(USAGE)).sort()).toEqual([
      `${USAGE}/buro.json`,
      `${USAGE}/kollege.json`
    ])
  })

  it('führt die Momentaufnahmen anderer zusammen, ohne die eigene Datei, Ungültiges und eigene Sessions', async () => {
    const files = memoryFiles({
      [`${USAGE}/kollege.json`]: colleague(),
      [`${USAGE}/luis-laptop.json`]: colleague().replace('"kollege"', '"selbst"'),
      [`${USAGE}/kaputt.json`]: '{',
      [`${USAGE}/notiz.txt`]: 'x'
    })
    const { route } = setUp({ files })
    const data = await route.call(costs.snapshot, undefined, fakePage(1))
    expect(data.sessions.map(({ sessionId }) => sessionId)).toEqual([sid('a')])
    expect(data.team?.machines).toEqual([{ name: 'kollege', writtenAt: '2026-12-18T00:00:00Z', sessions: 1 }])
    expect(data.team?.sessions.map(({ sessionId }) => sessionId)).toEqual([sid('x')])
    expect(data.team?.assignment.tickets[T1]?.sessions).toEqual([sid('a'), sid('x')])
    expect(data.assignment.tickets[T1]?.sessions).toEqual([sid('a')])
  })

  it('ohne Momentaufnahmen anderer gibt es kein Team', async () => {
    const { route } = setUp()
    expect(await route.call(costs.snapshot, undefined, fakePage(1))).not.toHaveProperty('team')
  })

  it('beobachtet mit dem Abo den Ordner der Momentaufnahmen und liest nach, wenn sich dort etwas tut', async () => {
    const { route, refresh, watcher } = setUp()
    const page = fakePage(1)
    await route.call(costs.watch, undefined, page)
    const watch = watcher.at(join(ROOT, '.minimap', 'usage'))!
    expect(watch.rule).toEqual({ depth: 0 })
    watch.touch('kollege.json')
    await vi.advanceTimersByTimeAsync(COST_COLLECT_MS)
    expect(refresh).toHaveBeenCalledTimes(1)
    route.send(costs.unwatch, undefined, page)
    expect(watch.closed).toBe(true)
  })

  it('meldet ohne Ordner `gone` und einen Fehler beim Schreiben mit Grund', async () => {
    expect(await setUp({ environment: null }).route.call(costs.saveTeamSnapshot, undefined, fakePage(1))).toEqual({
      kind: 'failed',
      reason: 'gone'
    })
    // Die eigene Datei von vor der Bezeichnung (nach dem Hostname, ohne Kennung), schreibgeschützt.
    const files = memoryFiles({ [`${USAGE}/luis-laptop.json`]: colleague() }, [`${USAGE}/luis-laptop.json`])
    const { route } = setUp({ files })
    expect(await route.call(costs.saveTeamSnapshot, undefined, fakePage(1))).toEqual({
      kind: 'failed',
      reason: 'read-only'
    })
  })
})
