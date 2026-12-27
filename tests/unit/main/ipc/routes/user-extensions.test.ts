/**
 * Die Liste der Nutzer-Erweiterungen für das Fenster (erweiterungen/10): Nutzerdaten und der Ordner des Fensters.
 * Dazu der Erweiterungs-Host (erweiterungen/12): abgeschaltete mit Grund, Aufrufe `ext.<id>.*`, abgesicherter Start.
 */
import { expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { userExtensions } from '@src/shared/contract/user-extensions'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeUserExtensions, type HostRoutes } from '@src/main/ipc/routes/user-extensions'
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
const keyOf = (id: string, environment?: AbsolutePath) => (environment ? `${id}.f1` : id)

it('liest mit dem Ordner des Fensters; auf der Startseite nur die Nutzerdaten', async () => {
  const list = vi.fn(async (environment?: AbsolutePath) => [
    { id: 'zaehler', place: 'user' as const, state: { kind: 'ready' as const } },
    ...(environment ? [{ id: 'team', place: 'folder' as const, state: { kind: 'untrusted' as const } }] : [])
  ])
  const registry = { environmentOf: (page: Page) => (page === inFolder ? { path: root, name: 'minimap' } : null) }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(router, { list, trust: vi.fn(), revokeTrust: vi.fn(), keyOf }, registry, fakeHost())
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
  const registry = { environmentOf: (page: Page) => (page === inFolder ? { path: root, name: 'minimap' } : null) }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(router, { list: async () => [], trust, revokeTrust, keyOf }, registry, fakeHost())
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
      { environmentOf: () => null },
      host
    )
  )
  expect((await harness.call(userExtensions.list, undefined, inFolder)).map(({ state }) => state)).toEqual([
    { kind: 'failed', reason: 'crashed' },
    { kind: 'ready' }
  ])
  expect(host.refresh).toHaveBeenCalled()
})

it('ein Aufruf ext.<id>.<name> geht an die Instanz für den Ordner des Fensters (erweiterungen/12, Q20)', async () => {
  const host = fakeHost({ call: vi.fn(async () => ({ output: 3 })) })
  const registry = { environmentOf: (page: Page) => (page === inFolder ? { path: root, name: 'minimap' } : null) }
  const harness = routeHarness<Page>((router) =>
    routeUserExtensions(router, { list: async () => [], trust: vi.fn(), revokeTrust: vi.fn(), keyOf }, registry, host)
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
      { environmentOf: () => null },
      host
    )
  )
  expect(await harness.call(userExtensions.mode, undefined, inFolder)).toEqual({ safeMode: true, announce: true })
  // Der Hinweis kommt einmal je Lauf, auch mit mehreren Fenstern.
  expect(await harness.call(userExtensions.mode, undefined, onStartPage)).toEqual({ safeMode: true, announce: false })
  await harness.call(userExtensions.restart, { safeMode: false }, inFolder)
  expect(host.restart).toHaveBeenCalledWith(false)
})
