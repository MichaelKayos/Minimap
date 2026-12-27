import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import type { CoreContext } from '@src/main/ipc/plugins/core-context'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { startSwitched } from '@tests/support/switched-plugins'

// Probe-Erweiterungen: `store` bietet einen Dienst, `reader` nutzt ihn (erweiterungen/05, Q22).
const count = request('reader.count', { in: v.string(), out: v.number() })
const plugin = <const Id extends string, const U extends readonly string[]>(id: Id, uses: U) =>
  definePlugin({ id, uses, contract: {}, messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} })
const store = plugin('store', [])
const reader = definePlugin({ ...plugin('reader', ['store']), contract: { reader: { count } } })

const started = vi.fn<(id: string) => void>()
const ended = vi.fn<(id: string) => void>()
const storeMain = defineMainPlugin(store, {
  fields: { initial: true },
  provides: ({ core, own }: CoreContext<{ initial: number }>) => {
    started('store')
    own({ dispose: () => ended('store') })
    const words = new Map<string, number>([['start', core.initial]])
    return { lengthOf: (word: string) => words.get(word) ?? word.length }
  },
  routes: () => ({})
})
const readerMain = defineMainPlugin(reader, {
  uses: { store: storeMain },
  provides: ({ used }) => {
    started('reader')
    return { running: () => used.store.lengthOf('abc') }
  },
  routes: (router, _context, { used }) => ({
    reader: router.area(reader.contract.reader, { count: (word) => used.store.lengthOf(word) })
  }),
  contributes: { running: ({ provided }) => provided.running(), keepsAlive: () => true }
})

const log = { error: vi.fn() }
const window = fakePage(1)

describe('Dienste zwischen Erweiterungen im Hauptprozess (erweiterungen/05)', () => {
  it('startet in Abhängigkeitsfolge und reicht den Dienst typisiert an den Nutzer', async () => {
    started.mockClear()
    const route = routeHarness<Page>((router) => {
      // Der Nutzer steht vorn in der Liste; er startet trotzdem nach dem, was er nutzt.
      startSwitched([readerMain, storeMain], router, { initial: 7 }, log)
    })
    // Vor dem ersten Gebrauch startet keiner (erweiterungen/19); der erste Aufruf startet erst, was er nutzt.
    expect(started).not.toHaveBeenCalled()
    expect(await route.call(count, 'start', window)).toBe(7)
    expect(started.mock.calls.map(([id]) => id)).toEqual(['store', 'reader'])
    expect(await route.call(count, 'word', window)).toBe(4)
  })

  it('fehlt, was eine Erweiterung nutzt, startet sie nicht und hat keinen Bereich („braucht X“)', async () => {
    started.mockClear()
    let scopes: ReadonlyMap<string, unknown> = new Map()
    const route = routeHarness<Page>((router) => {
      scopes = startSwitched([readerMain], router, { initial: 7 }, log)
    })
    expect([...scopes.keys()]).toEqual([])
    expect(started).not.toHaveBeenCalled()
    await expect(route.call(count, 'a', window)).rejects.toThrow('Kein Handler für reader.count.')
  })

  it('Beiträge gehen in den Behälter und enden mit dem Bereich der Erweiterung, ebenso ihre Dienste', async () => {
    ended.mockClear()
    const contributions = createPluginContributions(log)
    let scopes: ReadonlyMap<string, { dispose(): void }> = new Map()
    const route = routeHarness<Page>((router) => {
      scopes = startSwitched([storeMain, readerMain], router, { initial: 7 }, log, { contributions })
    })
    // Vor dem ersten Gebrauch neutral (erweiterungen/19); der erste Aufruf startet beide.
    expect(contributions.running()).toBe(0)
    await route.call(count, 'start', window)
    expect(contributions.running()).toBe(3)
    expect(contributions.keepsAlive()).toBe(true)
    scopes.get('reader')?.dispose()
    expect(contributions.running()).toBe(0)
    expect(contributions.keepsAlive()).toBe(false)
    scopes.get('store')?.dispose()
    expect(ended).toHaveBeenCalledWith('store')
  })

  it('die Typprüfung verlangt den genutzten Teil und kennt seinen Dienst', () => {
    defineMainPlugin(reader, {
      uses: { store: storeMain },
      routes: (router, _context, { used }) => ({
        // @ts-expect-error Der Dienst von `store` kennt kein `size`.
        reader: router.area(reader.contract.reader, { count: () => used.store.size })
      })
    })
    defineMainPlugin(reader, {
      // @ts-expect-error `reader` nutzt `store`, nicht `other`.
      uses: { other: storeMain },
      routes: (router) => ({ reader: router.area(reader.contract.reader, { count: () => 0 }) })
    })
    expect(readerMain.uses?.store).toBe(storeMain)
  })
})

describe('Behälter der Beiträge (erweiterungen/05)', () => {
  it('ohne Beiträge: nichts läuft, nichts hält, keine eigenen Sessions, kein Abschnitt im Tray', async () => {
    const contributions = createPluginContributions(log)
    expect(contributions.running()).toBe(0)
    expect(contributions.keepsAlive()).toBe(false)
    expect((await contributions.ownSessions()).size).toBe(0)
    expect(contributions.tray()).toEqual([])
    expect(() => contributions.environmentOpened('/p' as never).dispose()).not.toThrow()
  })

  it('fasst die Beiträge mehrerer Erweiterungen zusammen; ein Ordner endet für alle', async () => {
    const contributions = createPluginContributions(log)
    const closed = vi.fn<(id: string) => void>()
    const section = { status: 'läuft' }
    contributions.add('a', {
      running: () => 2,
      ownSessions: async () => new Set(['s1' as never]),
      environmentOpened: () => ({ dispose: () => closed('a') }),
      tray: () => section
    })
    contributions.add('b', {
      running: () => 1,
      ownSessions: async () => new Set(['s2' as never]),
      environmentOpened: () => ({ dispose: () => closed('b') }),
      tray: () => undefined
    })
    expect(contributions.running()).toBe(3)
    expect([...(await contributions.ownSessions())]).toEqual(['s1', 's2'])
    expect(contributions.tray()).toEqual([section])
    contributions.environmentOpened('/p' as never).dispose()
    expect(closed.mock.calls.map(([id]) => id)).toEqual(['b', 'a'])
  })
})
