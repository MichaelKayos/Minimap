import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

// Probe-Erweiterungen für den Schalter der Liste (erweiterungen/07, Q11): `chat` nutzt den Dienst von `store`.
const get = request('store.get', { in: v.string(), out: v.string() })
const say = request('chat.say', { in: v.string(), out: v.string() })
const messages = { de: {}, en: {} }
const base = { messages, settings: {}, menuCommands: {}, pages: {} }
const store = definePlugin({ id: 'store', contract: { store: { get } }, ...base })
const chat = definePlugin({ id: 'chat', contract: { chat: { say } }, uses: ['store'], ...base })

const built = vi.fn<(what: string) => void>()
const storeMain = defineMainPlugin(store, {
  provides: (_parts, _used, scope) => {
    built('store')
    const prefix = { value: 'store:' }
    scope.own({ dispose: () => built('store-ende') })
    return prefix
  },
  routes: (router, _parts, { provided }) => ({
    store: router.area(store.contract.store, { get: (input) => `${provided.value}${input}` })
  })
})
const chatMain = defineMainPlugin(chat, {
  uses: { store: storeMain },
  routes: (router, _parts, { used }) => ({
    chat: router.area(chat.contract.chat, { say: (input) => `${used.store.value}${input}` })
  })
})
const list = [storeMain, chatMain] as const
const log = { error: vi.fn(), info: vi.fn() }
const window = fakePage(1)

function switched(disabled: string[] = []) {
  const settings = createSettings({ appData: fakeAppData(), broadcast: vi.fn(), log })
  settings.set('disabledPlugins', disabled)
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
    settings.set('disabledPlugins', ['chat'])
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
    expect(await route.call(get, 'a', window)).toBe('store:a')
    settings.set('disabledPlugins', [])
    expect(await route.call(say, 'b', window)).toBe('store:b')
    // `store` lief durch: kein zweiter Aufbau seines Dienstes.
    expect(built.mock.calls).toEqual([['store']])
  })

  it('schaltet man den genutzten ab, endet auch der Nutzer; danach starten beide in ihrer Folge', async () => {
    built.mockClear()
    const { route, settings } = switched()
    settings.set('disabledPlugins', ['store'])
    expect(built.mock.calls).toEqual([['store'], ['store-ende']])
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
    settings.set('disabledPlugins', [])
    expect(await route.call(say, 'b', window)).toBe('store:b')
  })

  it('der Abbau beendet alle und hört nicht mehr auf den Schalter', async () => {
    const { route, settings, running } = switched()
    running.dispose()
    await expect(route.call(get, 'a', window)).rejects.toThrow(missing('store.get'))
    settings.set('disabledPlugins', ['chat'])
    settings.set('disabledPlugins', [])
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))
  })

  it('wirft ein Start, endet sein Bereich: fehlgeschlagen mit Grund, die übrigen starten weiter', async () => {
    const ended = vi.fn()
    const broken = definePlugin({ id: 'kaputt', contract: {}, ...base })
    const brokenMain = defineMainPlugin(broken, {
      provides: (_parts, _used, scope) => void scope.own({ dispose: ended }),
      routes: () => {
        throw new Error('Routen kaputt')
      }
    })
    const settings = createSettings({ appData: fakeAppData(), broadcast: vi.fn(), log })
    let running: ReturnType<typeof switchMainPlugins> | undefined
    const route = routeHarness<Page>((router) => {
      running = switchMainPlugins([brokenMain, storeMain, chatMain], router, {}, log, { settings })
    })

    expect(ended).toHaveBeenCalledTimes(1)
    expect(running?.failures()).toEqual(new Map([['kaputt', 'load-failed']]))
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
      routes: (router, _parts, { provided }) => ({
        store: router.area(store2.contract.store, { get: (input) => `${provided.value}${input}` })
      })
    })
    const user = defineMainPlugin(chat, {
      uses: { store: flaky },
      routes: (router, _parts, { used }) => ({
        chat: router.area(chat.contract.chat, { say: (input) => `${used.store.value}${input}` })
      })
    })
    const settings = createSettings({ appData: fakeAppData(), broadcast: vi.fn(), log })
    let running: ReturnType<typeof switchMainPlugins> | undefined
    const route = routeHarness<Page>((router) => {
      running = switchMainPlugins([flaky, user], router, {}, log, { settings })
    })
    await expect(route.call(say, 'b', window)).rejects.toThrow(missing('chat.say'))

    fail = false
    settings.set('disabledPlugins', ['store'])
    expect(running?.failures().size).toBe(0)
    settings.set('disabledPlugins', [])
    expect(await route.call(say, 'b', window)).toBe('neu:b')
  })

  it('schnelles Aus und Ein: Sie startet erst wieder, wenn ihr Altes zu Ende geschlossen ist', async () => {
    built.mockClear()
    let finish = () => {}
    const slow = definePlugin({ id: 'langsam', contract: {}, ...base })
    const slowMain = defineMainPlugin(slow, {
      provides: (_parts, _used, scope) => {
        built('langsam')
        scope.closes({ close: () => new Promise<void>((done) => (finish = done)) })
      },
      routes: () => ({})
    })
    const settings = createSettings({ appData: fakeAppData(), broadcast: vi.fn(), log })
    routeHarness<Page>((router) => void switchMainPlugins([slowMain], router, {}, log, { settings }))

    settings.set('disabledPlugins', ['langsam'])
    settings.set('disabledPlugins', [])
    await Promise.resolve()
    expect(built).toHaveBeenCalledTimes(1)

    finish()
    await vi.waitFor(() => expect(built).toHaveBeenCalledTimes(2))
  })
})
