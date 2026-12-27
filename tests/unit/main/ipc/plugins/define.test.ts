import { inPluginOrder } from '@src/shared/plugins/parts-by-id'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { request } from '@src/shared/contract/define'
import { corePlugins } from '@src/shared/plugins'
import { definePlugin } from '@src/shared/plugins/define'
import { Scope } from '@src/main/lifecycle'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { testGitMain } from './test-git-main'
import { mainPlugins } from '@src/main/ipc/plugins'
import type { CoreContext } from '@src/main/ipc/plugins/core-context'
import { defineMainPlugin, type MainPartsById } from '@src/main/ipc/plugins/define'
import type { AppRouter } from '@src/main/ipc/sender'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { startSwitched } from '@tests/support/switched-plugins'

// Probe-Erweiterungen für Start und Abschalten, unabhängig von der Liste der Kern-Erweiterungen (erweiterungen/03).
const ping = request('probe.ping', { in: v.string(), out: v.string() })
const echo = request('other.echo', { in: v.string(), out: v.string() })
const messages = { de: {}, en: {} }
const probe = definePlugin({
  id: 'probe',
  contract: { probe: { ping } },
  messages,
  settings: {},
  menuCommands: {},
  pages: {}
})
const other = definePlugin({
  id: 'other',
  contract: { other: { echo } },
  messages,
  settings: {},
  menuCommands: {},
  pages: {}
})

const released = vi.fn<(what: string) => void>()
const probeMain = defineMainPlugin(probe, {
  fields: { answer: true },
  routes: (router, { core }: CoreContext<{ answer: string }>) => ({
    probe: {
      dispose: ((area) => () => {
        area.dispose()
        released('probe')
      })(router.area(probe.contract.probe, { ping: (input) => `${core.answer}:${input}` }))
    }
  })
})
const otherMain = defineMainPlugin(other, {
  fields: { prefix: true },
  routes: (router, { core }: CoreContext<{ prefix: string }>) => ({
    other: router.area(other.contract.other, { echo: (input) => `${core.prefix}${input}` })
  })
})
const list = inPluginOrder([probe, other], {
  other: otherMain,
  probe: probeMain
} as const satisfies MainPartsById<[typeof probe, typeof other]>)
const log = { error: vi.fn() }
const window = fakePage(1)

function started(parent?: Scope) {
  let scopes: ReadonlyMap<string, { dispose(): void }> = new Map()
  const route = routeHarness<Page>((router) => {
    scopes = startSwitched(list, router, { answer: 'pong', prefix: '> ' }, log, { parent })
  })
  return { route, scopes }
}

describe('Haupt-Teile der Erweiterungen (erweiterungen/03)', () => {
  it('die Liste der Haupt-Teile folgt den Kern-Erweiterungen', () => {
    // Breit typisiert: Auch eine leere Liste übersetzt, etwa ohne den Systemmonitor (Probe „Entfernen“, erweiterungen/04).
    const parts: readonly { plugin: { id: string } }[] = mainPlugins(createTraceStore().ports, testGitMain())
    const plugins: readonly { id: string }[] = corePlugins
    expect(parts.map(({ plugin }) => plugin.id)).toEqual(plugins.map(({ id }) => id))
  })

  it('meldet die Routen jedes Teils mit seinen Parts an, je Erweiterung ein Kind-Scope', async () => {
    const { route, scopes } = started()
    expect([...scopes.keys()]).toEqual(['probe', 'other'])
    expect(await route.call(ping, 'a', window)).toBe('pong:a')
    expect(await route.call(echo, 'b', window)).toBe('> b')
  })

  it('Abschalten gibt alles frei, was die Erweiterung angemeldet hat, und nur das', async () => {
    released.mockClear()
    const { route, scopes } = started()
    // Gestartet wird beim ersten Gebrauch (erweiterungen/19); erst dann hat sie etwas angemeldet.
    expect(await route.call(ping, 'a', window)).toBe('pong:a')
    scopes.get('probe')?.dispose()
    expect(released).toHaveBeenCalledWith('probe')
    await expect(route.call(ping, 'a', window)).rejects.toThrow('Kein Handler für probe.ping.')
    expect(await route.call(echo, 'b', window)).toBe('> b')
  })

  it('die Bereiche enden mit dem Elternbereich', async () => {
    const parent = new Scope(log)
    const { route } = started(parent)
    parent.dispose()
    await expect(route.call(ping, 'a', window)).rejects.toThrow('Kein Handler für probe.ping.')
    await expect(route.call(echo, 'b', window)).rejects.toThrow('Kein Handler für other.echo.')
  })

  it('die Typprüfung verlangt jeden Teil, jeden Bereich und alle Parts', () => {
    // @ts-expect-error Der Teil von `other` fehlt (TS1360).
    void ({ probe: probeMain } as const satisfies MainPartsById<[typeof probe, typeof other]>)
    defineMainPlugin(probe, {
      // @ts-expect-error Der Bereich `probe` fehlt in der Rückgabe.
      routes: () => ({})
    })
    const router = {} as AppRouter
    // @ts-expect-error `prefix` fehlt: `otherMain` braucht ihn.
    void (() => startSwitched(list, router, { answer: 'pong' }, log))
    expect(list).toHaveLength(2)
  })
})
