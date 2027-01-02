import { jsonSettings } from '@src/main/adapters/app-data/settings'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { switchesOff } from '@tests/support/switched-plugins'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

// Probe-Erweiterungen für den Schalter der Liste (erweiterungen/07, Q11): `chat` nutzt den Dienst von `store`.
const get = request('store.get', { in: v.string(), out: v.string() })
const say = request('chat.say', { in: v.string(), out: v.string() })
/** Ein Kanal je Probe ohne Dienst: Gestartet wird beim ersten Gebrauch (erweiterungen/19). */
const ping = (area: string) => request(`${area}.ping`, { in: v.string(), out: v.string() })
const brokenPing = ping('kaputt')
const slowPing = ping('langsam')
const messages = { de: {}, en: {} }
const base = { messages, settings: {}, menuCommands: {}, pages: {} }
const store = definePlugin({ id: 'store', contract: { store: { get } }, ...base })
const chat = definePlugin({ id: 'chat', contract: { chat: { say } }, uses: ['store'], ...base })

const built = vi.fn<(what: string) => void>()
const storeMain = defineMainPlugin(store, {
  provides: ({ own }) => {
    built('store')
    const prefix = { value: 'store:' }
    own({ dispose: () => built('store-ende') })
    return prefix
  },
  routes: (router, _context, { provided }) => ({
    store: router.area(store.contract.store, { get: (input) => `${provided.value}${input}` })
  })
})
const chatMain = defineMainPlugin(chat, {
  uses: { store: storeMain },
  routes: (router, _context, { used }) => ({
    chat: router.area(chat.contract.chat, { say: (input) => `${used.store.value}${input}` })
  })
})
const list = [storeMain, chatMain] as const
const log = { error: vi.fn(), info: vi.fn() }
const window = fakePage(1)

function switched(disabled: string[] = []) {
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  settings.set('pluginSwitches', switchesOff(disabled))
  let running = { dispose: () => {} }
  const route = routeHarness<Page>((router) => {
    running = switchMainPlugins(list, router, {}, log, { settings })
  })
  return { route, settings, running }
}

const missing = (channel: string) => `Kein Handler für ${channel}.`

describe('Schalter der Haupt-Teile (erweiterungen/07, Q11)', () => {
  it('startet alle, solange keine abgeschaltet ist', async () => {
    const { route } = switched()
    expect(await route.call(get, 'a', window)).toBe('store:a')
    expect(await route.call(say, 'b', window)).toBe('store:b')
  })

  it('eine abgeschaltete startet nicht, und wer sie nutzt, auch nicht', async () => {
    const { route } = switched(['store'])
    await expect(route.call(get, 'a', window)).rejects.toThrow(missing('store.get'))
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
  })

  it('Abschalten ohne Neustart gibt den Bereich frei, Einschalten startet sie neu', async () => {
    built.mockClear()
    const { route, settings } = switched()
    settings.set('pluginSwitches', { chat: 'off' })
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
    expect(await route.call(get, 'a', window)).toBe('store:a')
    settings.set('pluginSwitches', {})
    expect(await route.call(say, 'b', window)).toBe('store:b')
    // `store` lief durch: kein zweiter Aufbau seines Dienstes.
    expect(built.mock.calls).toEqual([['store']])
  })

  it('schaltet man den genutzten ab, endet auch der Nutzer; danach starten beide in ihrer Folge', async () => {
    built.mockClear()
    const { route, settings } = switched()
    // Gestartet wird beim ersten Gebrauch (erweiterungen/19).
    expect(await route.call(say, 'a', window)).toBe('store:a')
    settings.set('pluginSwitches', { store: 'off' })
    expect(built.mock.calls).toEqual([['store'], ['store-ende']])
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
    settings.set('pluginSwitches', {})
    expect(await route.call(say, 'b', window)).toBe('store:b')
  })

  it('der Abbau beendet alle und hört nicht mehr auf den Schalter', async () => {
    const { route, settings, running } = switched()
    running.dispose()
    await expect(route.call(get, 'a', window)).rejects.toThrow(missing('store.get'))
    settings.set('pluginSwitches', { chat: 'off' })
    settings.set('pluginSwitches', {})
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
  })

  it('wirft ein Start, endet sein Bereich: fehlgeschlagen mit Grund, die übrigen starten weiter', async () => {
    const ended = vi.fn()
    const broken = definePlugin({ id: 'kaputt', contract: { kaputt: { ping: brokenPing } }, ...base })
    const brokenMain = defineMainPlugin(broken, {
      provides: ({ own }) => void own({ dispose: ended }),
      routes: () => {
        throw new Error('Routen kaputt')
      }
    })
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    let running: ReturnType<typeof switchMainPlugins> | undefined
    const route = routeHarness<Page>((router) => {
      running = switchMainPlugins([brokenMain, storeMain, chatMain], router, {}, log, { settings })
    })

    // Der Start beim ersten Gebrauch wirft: Die Anfrage bekommt not-running, der Schalter gleicht danach ab.
    await expect(route.call(brokenPing, 'x', window)).rejects.toMatchObject({ failure: { kind: 'not-running' } })
    expect(ended).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(running?.failures()).toEqual(new Map([['kaputt', 'load-failed']])))
    await expect(route.call(brokenPing, 'x', window)).rejects.toThrow(missing('kaputt.ping'))
    expect(log.error).toHaveBeenCalledWith('Erweiterung kaputt starten', expect.any(Error))
    expect(await route.call(say, 'b', window)).toBe('store:b')
  })

  it('wer eine fehlgeschlagene nutzt, startet nicht; aus- und wieder eingeschaltet versucht sie es neu', async () => {
    let fail = true
    const store2 = definePlugin({ id: 'store', contract: { store: { get } }, ...base })
    const flaky = defineMainPlugin(store2, {
      provides: () => {
        if (fail) throw new Error('Dienst kaputt')
        return { value: 'neu:' }
      },
      routes: (router, _context, { provided }) => ({
        store: router.area(store2.contract.store, { get: (input) => `${provided.value}${input}` })
      })
    })
    const user = defineMainPlugin(chat, {
      uses: { store: flaky },
      routes: (router, _context, { used }) => ({
        chat: router.area(chat.contract.chat, { say: (input) => `${used.store.value}${input}` })
      })
    })
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    let running: ReturnType<typeof switchMainPlugins> | undefined
    const onAvailable = vi.fn()
    const route = routeHarness<Page>((router) => {
      running = switchMainPlugins([flaky, user], router, {}, log, { settings, onAvailable })
    })
    expect(onAvailable).toHaveBeenLastCalledWith(['store', 'chat'], new Set(), new Map())
    // Was sie nutzt, startet nicht: Die Anfrage bekommt not-running, danach steht sie nicht mehr bereit.
    await expect(route.call(say, 'b', window)).rejects.toMatchObject({ failure: { kind: 'not-running' } })
    await vi.waitFor(() => expect(running?.failures()).toEqual(new Map([['store', 'load-failed']])))
    expect(onAvailable).toHaveBeenLastCalledWith([], new Set(), new Map([['store', 'load-failed']]))
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))

    fail = false
    settings.set('pluginSwitches', { store: 'off' })
    expect(running?.failures().size).toBe(0)
    settings.set('pluginSwitches', {})
    expect(onAvailable).toHaveBeenLastCalledWith(['store', 'chat'], new Set(), new Map())
    expect(await route.call(say, 'b', window)).toBe('neu:b')
    expect(onAvailable).toHaveBeenLastCalledWith(['store', 'chat'], new Set(['store', 'chat']), new Map())
  })

  it('der verspätete Fehler des ersten Bereichs lässt den neuen Bereich derselben ID in Ruhe', async () => {
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    let first = true
    const flaky = defineMainPlugin(store, {
      routes(router) {
        if (first) throw new Error('alter Start')
        return { store: router.area(store.contract.store, { get: (input) => input }) }
      }
    })
    const route = routeHarness<Page>((router) => void switchMainPlugins([flaky], router, {}, log, { settings }))
    const old = route.call(get, 'alt', window)
    first = false
    settings.set('pluginSwitches', { store: 'off' })
    settings.set('pluginSwitches', {})
    await expect(old).rejects.toMatchObject({ failure: { kind: 'not-running' } })
    expect(await route.call(get, 'neu', window)).toBe('neu')
  })

  it('schnelles Aus und Ein: Sie startet erst wieder, wenn ihr Altes zu Ende geschlossen ist', async () => {
    built.mockClear()
    let finish = () => {}
    const slow = definePlugin({ id: 'langsam', contract: { langsam: { ping: slowPing } }, ...base })
    const slowMain = defineMainPlugin(slow, {
      provides: ({ closes }) => {
        built('langsam')
        closes({ close: () => new Promise<void>((done) => (finish = done)) })
      },
      routes: (router) => ({ langsam: router.area(slow.contract.langsam, { ping: (input) => input }) })
    })
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    const route = routeHarness<Page>((router) => void switchMainPlugins([slowMain], router, {}, log, { settings }))
    expect(await route.call(slowPing, 'a', window)).toBe('a')

    settings.set('pluginSwitches', { langsam: 'off' })
    settings.set('pluginSwitches', {})
    await Promise.resolve()
    // Wieder an steht sie erst bereit, wenn ihr Altes geschlossen ist; dann startet sie beim nächsten Gebrauch.
    await expect(route.call(slowPing, 'b', window)).rejects.toThrow(missing('langsam.ping'))
    expect(built).toHaveBeenCalledTimes(1)

    finish()
    await vi.waitFor(() => expect(route.call(slowPing, 'c', window)).resolves.toBe('c'))
    expect(built).toHaveBeenCalledTimes(2)
  })
})

describe('Schalter mit Vorgabe (erweiterungen/37)', () => {
  it('eine Probe mit Vorgabe aus startet nicht, bis ausdrücklich „an“ gesetzt ist', async () => {
    const offByDefault = definePlugin({ id: 'store', defaultSwitch: 'off', contract: { store: { get } }, ...base })
    const main = defineMainPlugin(offByDefault, {
      routes: (router) => ({ store: router.area(offByDefault.contract.store, { get: (input) => `aus:${input}` }) })
    })
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    const route = routeHarness<Page>((router) => void switchMainPlugins([main], router, {}, log, { settings }))
    await expect(route.call(get, 'a', window)).rejects.toThrow(missing('store.get'))
    settings.set('pluginSwitches', { store: 'on' })
    expect(await route.call(get, 'a', window)).toBe('aus:a')
  })
  it('eine feste startet trotz gespeichertem „aus“, und wer sie nutzt, auch (architecture/130)', async () => {
    const fixedStore = definePlugin({ id: 'store', switch: 'fixed', contract: { store: { get } }, ...base })
    const fixedMain = defineMainPlugin(fixedStore, {
      provides: () => ({ value: 'fest:' }),
      routes: (router, _parts, { provided }) => ({
        store: router.area(fixedStore.contract.store, { get: (input) => `${provided.value}${input}` })
      })
    })
    const user = defineMainPlugin(chat, {
      uses: { store: fixedMain },
      routes: (router, _parts, { used }) => ({
        chat: router.area(chat.contract.chat, { say: (input) => `${used.store.value}${input}` })
      })
    })
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    settings.set('pluginSwitches', { store: 'off' })
    const route = routeHarness<Page>(
      (router) => void switchMainPlugins([user, fixedMain], router, {}, log, { settings })
    )
    expect(await route.call(say, 'b', window)).toBe('fest:b')
    settings.set('pluginSwitches', { store: 'off', chat: 'off' })
    expect(await route.call(get, 'a', window)).toBe('fest:a')
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
  })

  it('schlägt eine feste fehl, bleibt sie fehlgeschlagen, auch mit gespeichertem „aus“ (architecture/130)', async () => {
    const fixedStore = definePlugin({ id: 'store', switch: 'fixed', contract: { store: { get } }, ...base })
    const broken = defineMainPlugin(fixedStore, {
      routes: () => {
        throw new Error('Git kaputt')
      }
    })
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    settings.set('pluginSwitches', { store: 'off' })
    let running: ReturnType<typeof switchMainPlugins> | undefined
    const route = routeHarness<Page>((router) => {
      running = switchMainPlugins([broken, chatMain], router, {}, log, { settings })
    })
    // Sie startet beim ersten Gebrauch (erweiterungen/19): Der scheitert, danach gleicht der Schalter ab.
    await expect(route.call(get, 'a', window)).rejects.toThrow()
    await Promise.resolve()
    expect(running?.failures()).toEqual(new Map([['store', 'load-failed']]))
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
  })
})
