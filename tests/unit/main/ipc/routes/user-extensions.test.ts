/**
 * Die Liste der Nutzer-Erweiterungen für das Fenster (erweiterungen/10): Nutzerdaten und der Ordner des Fensters.
 * Dazu der Erweiterungs-Host (erweiterungen/12): abgeschaltete mit Grund, Aufrufe `ext.<id>.*`, abgesicherter Start.
 */
import { expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { readManifest } from '@src/shared/extension-api/manifest'
import { probeManifest } from '@tests/support/user-probe'
import { userExtensions } from '@src/shared/contract/user-extensions'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeUserExtensions, type HostRoutes } from '@src/main/ipc/routes/user-extensions'
import type { PageReload } from '@src/main/windows'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const root = absolutePath('/projekte/minimap')
const inFolder = fakePage(1)
const onStartPage = fakePage(2)

/** Die Aufsicht über den Host als Ersatz: nichts abgeschaltet, kein Aufruf beantwortet. */
const fakeHost = (over: Partial<HostRoutes> = {}): HostRoutes => ({
  call: vi.fn(async () => ({ reason: 'not-running' as const })),
  failures: () => new Map(),
  refresh: vi.fn(async () => {}),
  safeMode: false,
  restart: vi.fn(),
  ...over
})
/** Das Neuladen als Ersatz: Der Nutzer stimmt sofort zu (`windows/reload-pages.ts`, eigener Test). */
const fakeReload = (over: Partial<PageReload> = {}): PageReload => ({
  one: vi.fn(async () => ({ reloaded: true as const })),
  ofEnvironment: async (_root, commit) => commit(),
  everyWindow: async (commit) => commit(),
  leaving: () => false,
  ...over
})
const noPages = { environmentPages: () => [], pages: () => [] }
const keyOf = (id: string, environment?: AbsolutePath) => (environment ? `${id}.f1` : id)

it('liest mit dem Ordner des Fensters; auf der Startseite nur die Nutzerdaten', async () => {
  const list = vi.fn(async (environment?: AbsolutePath) => [
    { id: 'zaehler', place: 'user' as const, state: { kind: 'ready' as const } },
    ...(environment ? [{ id: 'team', place: 'folder' as const, state: { kind: 'untrusted' as const } }] : [])
  ])
  const registry = {
    ...noPages,
    environmentOf: (page: Page) => (page === inFolder ? { path: root, name: 'minimap' } : null)
  }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(
      router,
      { list, trust: vi.fn(), revokeTrust: vi.fn(), keyOf },
      registry,
      fakeHost(),
      fakeReload()
    )
  )
  expect((await harness.call(userExtensions.list, undefined, inFolder)).map(({ id }) => id)).toEqual([
    'zaehler',
    'team'
  ])
  expect(list).toHaveBeenLastCalledWith(root)
  expect((await harness.call(userExtensions.list, undefined, onStartPage)).map(({ id }) => id)).toEqual(['zaehler'])
  expect(list).toHaveBeenLastCalledWith(undefined)
})

it('Vertrauen und Zurücknehmen gelten dem Ordner des Fensters; auf der Startseite gibt es keinen (erweiterungen/11)', async () => {
  const trust = vi.fn(() => ({ saved: true as const }))
  const revokeTrust = vi.fn(() => ({ saved: true as const }))
  const registry = {
    ...noPages,
    environmentOf: (page: Page) => (page === inFolder ? { path: root, name: 'minimap' } : null)
  }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(router, { list: async () => [], trust, revokeTrust, keyOf }, registry, fakeHost(), fakeReload())
  )
  const hashes = { team: 'a'.repeat(64) }
  expect(await harness.call(userExtensions.trust, { hashes }, inFolder)).toEqual({ saved: true })
  expect(trust).toHaveBeenCalledWith(root, hashes)
  expect(await harness.call(userExtensions.revokeTrust, undefined, inFolder)).toEqual({ saved: true })
  expect(revokeTrust).toHaveBeenCalledWith(root)
  expect(await harness.call(userExtensions.trust, { hashes }, onStartPage)).toEqual({ reason: 'no-folder' })
  expect(await harness.call(userExtensions.revokeTrust, undefined, onStartPage)).toEqual({ reason: 'no-folder' })
  expect(trust).toHaveBeenCalledTimes(1)
})

it('was die Aufsicht abschaltete, steht als fehlgeschlagen mit Grund; nach dem Lesen gleicht sie ab (erweiterungen/12)', async () => {
  const list = async () => [
    { id: 'kaputt', place: 'user' as const, state: { kind: 'ready' as const } },
    { id: 'heil', place: 'user' as const, state: { kind: 'ready' as const } }
  ]
  const host = fakeHost({ failures: () => new Map([['kaputt', 'crashed' as const]]) })
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(
      router,
      { list, trust: vi.fn(), revokeTrust: vi.fn(), keyOf },
      { ...noPages, environmentOf: () => null },
      host,
      fakeReload()
    )
  )
  expect((await harness.call(userExtensions.list, undefined, inFolder)).map(({ state }) => state)).toEqual([
    { kind: 'failed', reason: 'crashed' },
    { kind: 'ready' }
  ])
  expect(host.refresh).toHaveBeenCalled()
})

it('die Liste nennt nur den Fortschritt des zugelassenen Hauptteils im eigenen Ordner', async () => {
  const read = readManifest(probeManifest('team', { main: 'main.js' }))
  if ('reason' in read) throw new Error('Probe fehlt')
  const lifecycleOf = vi.fn(() => 'active' as const)
  const part = { id: 'team', place: 'folder' as const, scope: 'f1', manifest: read.manifest }
  const list = async () => [
    { ...part, state: { kind: 'ready' as const } },
    { ...part, id: 'gesperrt', state: { kind: 'untrusted' as const } }
  ]
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(
      router,
      { list, trust: vi.fn(), revokeTrust: vi.fn(), keyOf },
      { ...noPages, environmentOf: () => ({ path: root, name: 'minimap' }) },
      fakeHost({ lifecycleOf }),
      fakeReload()
    )
  )
  const result = await harness.call(userExtensions.list, undefined, inFolder)
  expect(lifecycleOf.mock.calls).toEqual([['team.f1']])
  expect(result.map((one) => one.lifecycle)).toEqual(['active', undefined])
})

it('ein Aufruf ext.<id>.<name> geht an die Instanz für den Ordner des Fensters (erweiterungen/12, Q20)', async () => {
  const host = fakeHost({ call: vi.fn(async () => ({ output: 3 })) })
  const registry = {
    ...noPages,
    environmentOf: (page: Page) => (page === inFolder ? { path: root, name: 'minimap' } : null)
  }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(
      router,
      { list: async () => [], trust: vi.fn(), revokeTrust: vi.fn(), keyOf },
      registry,
      host,
      fakeReload()
    )
  )
  const call = { channel: 'ext.team.zaehlen', input: { von: 2 } }
  expect(await harness.call(userExtensions.call, call, inFolder)).toEqual({ output: 3 })
  expect(host.call).toHaveBeenLastCalledWith('team.f1', 'zaehlen', { von: 2 })
  await harness.call(userExtensions.call, call, onStartPage)
  expect(host.call).toHaveBeenLastCalledWith('team', 'zaehlen', { von: 2 })
})

it('abgesicherter Start: das Fenster fragt ihn ab und startet neu, mit oder ohne (erweiterungen/12, Q23)', async () => {
  const host = fakeHost({ safeMode: true })
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(
      router,
      { list: async () => [], trust: vi.fn(), revokeTrust: vi.fn(), keyOf },
      { ...noPages, environmentOf: () => null },
      host,
      fakeReload()
    )
  )
  expect(await harness.call(userExtensions.mode, undefined, inFolder)).toEqual({ safeMode: true, announce: true })
  // Der Hinweis kommt einmal je Lauf, auch mit mehreren Fenstern.
  expect(await harness.call(userExtensions.mode, undefined, onStartPage)).toEqual({ safeMode: true, announce: false })
  await harness.call(userExtensions.restart, { safeMode: false }, inFolder)
  expect(host.restart).toHaveBeenCalledWith(false)
})

it('Zurücknehmen läuft über das Neuladen aller Fenster des Ordners; danach enden die Haupt-Teile (erweiterungen/96)', async () => {
  const order: string[] = []
  const revokeTrust = vi.fn(() => (order.push('gespeichert'), { saved: true as const }))
  const host = fakeHost({ refresh: vi.fn(async () => void order.push('Haupt-Teile abgeglichen')) })
  const ofEnvironment: PageReload['ofEnvironment'] = async (asked, commit) => {
    order.push(`gefragt: ${asked}`)
    const result = commit()
    order.push('neu geladen')
    return result
  }
  const registry = { ...noPages, environmentOf: () => ({ path: root, name: 'minimap' }) }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(
      router,
      { list: async () => [], trust: vi.fn(), revokeTrust, keyOf },
      registry,
      host,
      fakeReload({ ofEnvironment })
    )
  )
  expect(await harness.call(userExtensions.revokeTrust, undefined, inFolder)).toEqual({ saved: true })
  expect(order).toEqual([`gefragt: ${root}`, 'gespeichert', 'Haupt-Teile abgeglichen', 'neu geladen'])
})

it('bricht der Nutzer ab, bleibt das Vertrauen; „Fenster neu laden“ gilt nur dem fragenden Fenster (erweiterungen/96)', async () => {
  const revokeTrust = vi.fn()
  const host = fakeHost()
  const canceled = async () => ({ reason: 'canceled' as const })
  const reload = fakeReload({ ofEnvironment: canceled, one: vi.fn(canceled) })
  const registry = { ...noPages, environmentOf: () => ({ path: root, name: 'minimap' }) }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(router, { list: async () => [], trust: vi.fn(), revokeTrust, keyOf }, registry, host, reload)
  )
  expect(await harness.call(userExtensions.revokeTrust, undefined, inFolder)).toEqual({ reason: 'canceled' })
  expect(revokeTrust).not.toHaveBeenCalled()
  expect(host.refresh).not.toHaveBeenCalled()
  expect(await harness.call(userExtensions.reloadWindow, undefined, inFolder)).toEqual({ reason: 'canceled' })
  expect(reload.one).toHaveBeenCalledExactlyOnceWith(inFolder)
})

it('nach dem Entzug fragt jedes neu geladene Fenster des Ordners einmal nicht; andere und das nächste Öffnen schon (E297)', async () => {
  const other = absolutePath('/projekte/anderes')
  const [beside, elsewhere] = [fakePage(3), fakePage(4)]
  const folderOf = new Map([
    [inFolder, root],
    [beside, root],
    [elsewhere, other]
  ])
  const opened = [...folderOf].map(([page, path]) => ({ page, environment: { path, name: 'x' } }))
  const registry = {
    environmentPages: () => opened,
    pages: () => opened.map(({ page }) => page),
    environmentOf: (page: Page) => opened.find((one) => one.page === page)?.environment ?? null
  }
  let saved: ReturnType<Parameters<typeof routeUserExtensions>[1]['revokeTrust']> = { reason: 'failed' }
  const extensions = { list: async () => [], trust: vi.fn(), revokeTrust: () => saved, keyOf }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(router, extensions, registry, fakeHost(), fakeReload())
  )
  const quiet = (page: Page) => harness.call(userExtensions.justRevoked, undefined, page)

  await harness.call(userExtensions.revokeTrust, undefined, inFolder)
  expect(await quiet(inFolder)).toBe(false)

  saved = { saved: true }
  await harness.call(userExtensions.revokeTrust, undefined, inFolder)
  expect(await quiet(elsewhere)).toBe(false)
  expect([await quiet(inFolder), await quiet(beside)]).toEqual([true, true])
  expect([await quiet(inFolder), await quiet(beside)]).toEqual([false, false])
})

it('bis die alte Seite weg ist, nimmt der Ordner kein Vertrauen an, und sie verbraucht die Auskunft nicht (M2-62)', async () => {
  let unloading = false
  const reload = fakeReload({ leaving: (folder) => unloading && folder === root })
  const trust = vi.fn(() => ({ saved: true as const }))
  const registry = {
    environmentPages: () => [{ page: inFolder, environment: { path: root, name: 'x' } }],
    pages: () => [inFolder],
    environmentOf: () => ({ path: root, name: 'x' })
  }
  const extensions = { list: async () => [], trust, revokeTrust: () => ({ saved: true as const }), keyOf }
  const harness = routeHarness<Page>((router) => routeUserExtensions(router, extensions, registry, fakeHost(), reload))
  const hashes = { team: 'a'.repeat(64) }

  await harness.call(userExtensions.revokeTrust, undefined, inFolder)
  unloading = true
  expect(await harness.call(userExtensions.trust, { hashes }, inFolder)).toEqual({ reason: 'failed' })
  expect(await harness.call(userExtensions.justRevoked, undefined, inFolder)).toBe(false)
  expect(trust).not.toHaveBeenCalled()

  unloading = false
  expect(await harness.call(userExtensions.justRevoked, undefined, inFolder)).toBe(true)
  expect(await harness.call(userExtensions.trust, { hashes }, inFolder)).toEqual({ saved: true })
})

/** Drei Fenster, das dritte die Startseite, mit einem Lader, der merkt, wem vertraut wurde (erweiterungen/97). */
function profile(over: Partial<PageReload> = {}) {
  const pages = [inFolder, fakePage(3), onStartPage]
  const saves: { revoke: { saved: true } | { reason: 'failed' } } = { revoke: { saved: true } }
  const trust = vi.fn(() => ({ saved: true as const }))
  const revokeTrust = vi.fn(() => saves.revoke)
  const host = fakeHost()
  const registry = { environmentPages: () => [], pages: () => pages, environmentOf: () => null }
  const extensions = { list: async () => [], trust, revokeTrust, keyOf }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(router, extensions, registry, host, fakeReload(over))
  )
  const claim = (page: Page, hashes: Record<string, string>) =>
    harness.call(userExtensions.claimUserQuestion, { hashes }, page)
  return { pages, saves, trust, revokeTrust, host, harness, claim }
}
const hashOf = (letter: string) => letter.repeat(64)

it('Vertrauen für die Nutzerdaten gilt ohne Ordner; die anderen Fenster erfahren es und lesen neu (erweiterungen/97)', async () => {
  const { pages, trust, host, harness } = profile()
  const hashes = { eigen: hashOf('a') }
  for (const page of pages) vi.mocked(page.send).mockClear()
  expect(await harness.call(userExtensions.trustUser, { hashes }, onStartPage)).toEqual({ saved: true })
  expect(trust).toHaveBeenCalledExactlyOnceWith('user-data', hashes)
  expect(host.refresh).toHaveBeenCalled()
  const told = pages.filter((page) => vi.mocked(page.send).mock.calls.length > 0)
  expect(told).toEqual(pages.slice(0, 2))
  expect(pages[0]?.send).toHaveBeenCalledWith(userExtensions.userTrusted.channel, hashes)
})

it('je Inhalt darf nur ein Fenster fragen; anderer Inhalt fragt wieder (erweiterungen/97)', async () => {
  const { claim } = profile()
  expect(await claim(inFolder, { eigen: hashOf('a') })).toBe(true)
  expect(await claim(onStartPage, { eigen: hashOf('a') })).toBe(false)
  expect(await claim(onStartPage, { eigen: hashOf('b') })).toBe(true)
  expect(await claim(inFolder, { eigen: hashOf('b'), neu: hashOf('a') })).toBe(true)
})

it('Zurücknehmen für die Nutzerdaten lädt jedes Fenster neu, und keins fragt gleich wieder (erweiterungen/97, E297)', async () => {
  const order: string[] = []
  const everyWindow: PageReload['everyWindow'] = async (commit) => {
    order.push('alle gefragt')
    const result = commit()
    order.push('neu geladen')
    return result
  }
  const { saves, revokeTrust, harness, claim, pages } = profile({ everyWindow })
  saves.revoke = { reason: 'failed' }
  expect(await harness.call(userExtensions.revokeUserTrust, undefined, inFolder)).toEqual({ reason: 'failed' })
  expect(await claim(inFolder, { vorher: hashOf('a') })).toBe(true)
  saves.revoke = { saved: true }
  revokeTrust.mockImplementation(() => (order.push('gespeichert'), saves.revoke))
  order.length = 0
  expect(await harness.call(userExtensions.revokeUserTrust, undefined, inFolder)).toEqual({ saved: true })
  expect(revokeTrust).toHaveBeenLastCalledWith('user-data')
  expect(order).toEqual(['alle gefragt', 'gespeichert', 'neu geladen'])
  for (const page of pages) expect(await claim(page, { eigen: hashOf('a') })).toBe(false)
  expect(await claim(inFolder, { eigen: hashOf('b') })).toBe(true)
})

it('bricht ein Fenster ab, bleibt das Vertrauen für die Nutzerdaten (erweiterungen/97)', async () => {
  const { revokeTrust, harness } = profile({ everyWindow: async () => ({ reason: 'canceled' }) })
  expect(await harness.call(userExtensions.revokeUserTrust, undefined, inFolder)).toEqual({ reason: 'canceled' })
  expect(revokeTrust).not.toHaveBeenCalled()
})

it('bis die letzte alte Seite weg ist, nimmt niemand Vertrauen für die Nutzerdaten an (M2-62)', async () => {
  let unloading = true
  // Es geht um irgendeine Seite, nicht nur um die des Ordners.
  const { trust, harness, claim } = profile({ leaving: (folder) => folder === undefined && unloading })
  const hashes = { eigen: hashOf('a') }
  expect(await harness.call(userExtensions.trustUser, { hashes }, onStartPage)).toEqual({ reason: 'failed' })
  expect(await claim(inFolder, hashes)).toBe(false)
  expect(trust).not.toHaveBeenCalled()
  unloading = false
  expect(await claim(inFolder, hashes)).toBe(true)
  expect(await harness.call(userExtensions.trustUser, { hashes }, onStartPage)).toEqual({ saved: true })
})
