/**
 * Probe „Entfernen“ in der Oberfläche (erweiterungen/05): Eine Probe-Erweiterung trägt zu jedem Behälter des
 * Rahmens bei, den heute die Inbox braucht (Stores, die folgen; Quellen der Suche; Wörter der Fußzeile; Verweise
 * unter „Dieser Ordner“). Was der Rahmen liest, hängt nur an der Liste.
 */
import { describe, expect, it, vi } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'
import { ribbonProbe } from '@tests/support/ribbon-probe'
import { rendererPlugins } from '@src/renderer/src/plugins'
import { defineRendererPlugin, slotsOf } from '@src/renderer/src/plugins/define'
import type { SearchSource } from '@src/renderer/src/search/app-search'

const probe = definePlugin({
  id: 'probe',
  contract: {},
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: {}
})
const follow = vi.fn()
const source = { id: 'chats', search: () => [], open: () => undefined } satisfies SearchSource
const status = { name: 'ProbeStatus' }
const link = { name: 'ProbeLink' }
const probeRenderer = defineRendererPlugin(probe, {
  pages: {},
  commands: {},
  followers: () => [{ follow }],
  searchSources: () => [source],
  statusItems: [status],
  folderSettings: [link]
})

describe('Behälter des Rahmens (erweiterungen/05)', () => {
  it('in der Liste: jeder Beitrag kommt an seiner Stelle an', () => {
    const slots = slotsOf([probeRenderer])
    const followers = slots.followers.flatMap((make) => make())
    expect(followers).toHaveLength(1)
    followers[0]?.follow()
    expect(follow).toHaveBeenCalledOnce()
    expect(slots.searchSources.flatMap((make) => make())).toEqual([source])
    expect(slots.statusItems).toEqual([status])
    expect(slots.folderSettings).toEqual([link])
  })

  it('aus der Liste genommen: jeder Behälter ist leer', () => {
    const slots = slotsOf([])
    expect(slots.followers).toEqual([])
    expect(slots.searchSources).toEqual([])
    expect(slots.statusItems).toEqual([])
    expect(slots.folderSettings).toEqual([])
    expect(slots.sidebarLists).toEqual([])
    expect(slots.ribbonCounts).toEqual({})
  })

  it('Liste der Seitenleiste und Zähler je Ribbon-Bereich, mit dem Namen des Bereichs (erweiterungen/18)', () => {
    const list = { name: 'ProbeList' }
    const count = () => ({ needs: 1 })
    const part = defineRendererPlugin(ribbonProbe, {
      pages: { 'probe-page': { component: {} } },
      commands: {},
      sidebarLists: { probe: list },
      ribbonCount: { probe: count }
    })
    const slots = slotsOf([part])
    expect(slots.sidebarLists).toEqual([['probe', list]])
    expect(slots.ribbonCounts).toEqual({ probe: count })
    const user = defineRendererPlugin(definePlugin({ ...ribbonProbe, id: 'fremd', origin: 'user' }), {
      pages: { 'probe-page': { component: {} } },
      commands: {},
      sidebarLists: { probe: list }
    })
    expect(slotsOf([user]).sidebarLists).toEqual([['fremd.probe', list]])
    defineRendererPlugin(ribbonProbe, {
      pages: { 'probe-page': { component: {} } },
      commands: {},
      // @ts-expect-error Eine Liste gehört zu einem Ribbon-Bereich der Erweiterung.
      sidebarLists: { inbox: list }
    })
  })

  it('ein Teil ohne Beiträge trägt nichts bei; von den Kern-Erweiterungen von heute nur die Inbox', () => {
    expect(slotsOf([defineRendererPlugin(probe, { pages: {}, commands: {} })]).statusItems).toEqual([])
    // Das Wort der Inbox, solange ihre Zustellung pausiert (erweiterungen/08).
    expect(slotsOf(rendererPlugins).statusItems).toHaveLength(1)
  })
})
