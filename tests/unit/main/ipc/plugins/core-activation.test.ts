/**
 * Haupt-Teile der Kern-Erweiterungen starten beim ersten Gebrauch (erweiterungen/19, Kriterium 1): Nach dem Start des
 * Schalters stehen nur Stellvertreter; die erste Anfrage startet einmal, zuerst, was der Teil nutzt. Neutrale
 * Beiträge starten nichts, auslösende schon; ein offener Ordner zählt je Ordner genau einmal.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'

const get = request('store.get', { in: v.string(), out: v.string() })
const say = request('chat.say', { in: v.string(), out: v.string() })
const stray = request('fremd.ping', { in: v.string(), out: v.string() })
const base = { messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} }
const store = definePlugin({ id: 'store', contract: { store: { get } }, ...base })
const chat = definePlugin({ id: 'chat', contract: { chat: { say } }, uses: ['store'], ...base })
const log = { error: vi.fn(), info: vi.fn() }
const window = fakePage(1)

function probes() {
  const provided = vi.fn<(id: string) => void>()
  const opened = vi.fn<(root: string) => void>()
  const storeMain = defineMainPlugin(store, {
    provides: () => (provided('store'), { value: 'store:' }),
    routes: (router, _context, { provided: own }) => ({
      store: router.area(store.contract.store, { get: (input) => `${own.value}${input}` })
    }),
    contributes: {
      running: (_own, root) => (root === undefined || root === '/eins' ? 2 : 0),
      environmentOpened: (_own, root) => (opened(root), { dispose: () => undefined })
    }
  })
  const chatMain = defineMainPlugin(chat, {
    uses: { store: storeMain },
    provides: () => void provided('chat'),
    routes: (router, _context, { used }) => ({
      chat: router.area(chat.contract.chat, { say: (input) => `${used.store.value}${input}` })
    })
  })
  return { provided, opened, list: [storeMain, chatMain] as const }
}

function switched(list: Parameters<typeof switchMainPlugins>[0]) {
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const contributions = createPluginContributions(log)
  let running: ReturnType<typeof switchMainPlugins> | undefined
  const route = routeHarness<Page>((router) => {
    running = switchMainPlugins(list, router, {}, log, { settings, contributions })
  })
  return { route, settings, contributions, running: running! }
}

describe('Start beim ersten Gebrauch (erweiterungen/19)', () => {
  it('vor dem ersten Aufruf läuft kein provides; die Kanäle sind trotzdem angemeldet', async () => {
    const { provided, list } = probes()
    const { route } = switched(list)
    expect(provided).not.toHaveBeenCalled()
    expect(route.registered.get(get.channel)).toBe(1)
    expect(route.registered.get(say.channel)).toBe(1)
    expect(await route.call(say, 'a', window)).toBe('store:a')
    expect(provided.mock.calls).toEqual([['store'], ['chat']])
    expect(await route.call(get, 'b', window)).toBe('store:b')
    expect(provided).toHaveBeenCalledTimes(2)
  })

  it('neutrale Beiträge starten nichts; ein offener Ordner startet sie, je Ordner genau einmal', () => {
    const { provided, opened, list } = probes()
    const { contributions } = switched(list)
    expect(contributions.running()).toBe(0)
    expect(contributions.running(absolutePath('/eins'))).toBe(0)
    expect(contributions.keepsAlive()).toBe(false)
    expect(contributions.tray()).toEqual([])
    expect(provided).not.toHaveBeenCalled()
    const first = contributions.environmentOpened(absolutePath('/eins'))
    expect(provided.mock.calls).toEqual([['store']])
    expect(opened.mock.calls).toEqual([['/eins']])
    contributions.environmentOpened(absolutePath('/zwei'))
    expect(opened.mock.calls).toEqual([['/eins'], ['/zwei']])
    expect(contributions.running()).toBe(2)
    expect(contributions.running(absolutePath('/eins'))).toBe(2)
    expect(contributions.running(absolutePath('/zwei'))).toBe(0)
    first.dispose()
  })

  it('die Fassade bietet nur die Beiträge aus contributes: ohne ownSessions startet nichts', async () => {
    const { provided, list } = probes()
    const { contributions } = switched(list)
    expect(await contributions.ownSessions()).toEqual(new Set())
    expect(provided).not.toHaveBeenCalled()
  })

  it('wieder eingeschaltet mit offenem Ordner startet sie neu und öffnet ihn genau einmal', async () => {
    const { provided, opened, list } = probes()
    const { contributions, settings } = switched(list)
    contributions.environmentOpened(absolutePath('/eins'))
    settings.set('pluginSwitches', { store: 'off' })
    settings.set('pluginSwitches', {})
    expect(opened.mock.calls).toEqual([['/eins'], ['/eins']])
    expect(provided.mock.calls).toEqual([['store'], ['store']])
  })

  it('abgeschaltet vor dem ersten Gebrauch baut sie nichts', () => {
    const { provided, list } = probes()
    const { settings } = switched(list)
    settings.set('pluginSwitches', { store: 'off' })
    expect(provided).not.toHaveBeenCalled()
  })

  it('mit einer Antwort vor dem Start (idle) liest ownSessions nur sie und startet nichts; gestartet fragt es den Teil', async () => {
    const idle = vi.fn(async () => new Set([sid('vorher')]))
    const reader = defineMainPlugin(store, {
      provides: () => ({ ids: new Set([sid('nachher')]) }),
      routes: (router) => ({ store: router.area(store.contract.store, { get: (input) => input }) }),
      contributes: { ownSessions: ({ provided }) => Promise.resolve(provided.ids) },
      idle: { ownSessions: idle }
    })
    const { contributions, route } = switched([reader])
    expect(await contributions.ownSessions()).toEqual(new Set([sid('vorher')]))
    expect(await contributions.ownSessions()).toEqual(new Set([sid('vorher')]))
    expect(idle).toHaveBeenCalledOnce()
    await route.call(get, 'a', window)
    expect(await contributions.ownSessions()).toEqual(new Set([sid('nachher')]))
  })

  it('ein Kanal außerhalb des Vertrags ist load-failed: not-running, der Schalter gleicht ab', async () => {
    const odd = defineMainPlugin(store, {
      routes: (router) => {
        router.handle(stray, (input) => input)
        return { store: router.area(store.contract.store, { get: (input) => input }) }
      }
    })
    const { route, running } = switched([odd])
    await expect(route.call(get, 'a', window)).rejects.toMatchObject({ failure: { kind: 'not-running' } })
    await vi.waitFor(() => expect(running.failures()).toEqual(new Map([['store', 'load-failed']])))
    expect(route.registered.get(stray.channel) ?? 0).toBe(0)
  })
})
