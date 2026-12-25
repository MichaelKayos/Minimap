/**
 * Probe „Entfernen“ in der Oberfläche (erweiterungen/05): Eine Probe-Erweiterung trägt zu jedem Behälter des
 * Rahmens bei, den heute die Inbox braucht (Stores, die folgen; Quellen der Suche; Wörter der Fußzeile; Verweise
 * unter „Dieser Ordner“). Was der Rahmen liest, hängt nur an der Liste.
 */
import { describe, expect, it, vi } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'
import { ribbonProbe } from '@tests/support/ribbon-probe'
import { userProbe } from '@tests/support/user-probe'
import mitRibbon from '@fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json'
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
const stdio = { name: 'ProbeStdio' }
const probeRenderer = defineRendererPlugin(probe, {
  pages: {},
  followers: () => [{ follow }],
  searchSources: () => [source],
  statusItems: [status],
  stdioSettings: [stdio]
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
    expect(slots.stdioSettings).toEqual([stdio])
  })

  it('aus der Liste genommen: jeder Behälter ist leer', () => {
    const slots = slotsOf([])
    expect(slots.followers).toEqual([])
    expect(slots.searchSources).toEqual([])
    expect(slots.statusItems).toEqual([])
    expect(slots.stdioSettings).toEqual([])
    expect(slots.sidebarLists).toEqual([])
    expect(slots.ribbonCounts).toEqual({})
  })

  it('Liste der Seitenleiste und Zähler je Ribbon-Bereich, mit dem Namen des Bereichs (erweiterungen/18)', () => {
    const list = { name: 'ProbeList' }
    const count = () => ({ needs: 1 })
    const part = defineRendererPlugin(ribbonProbe, {
      pages: { 'probe-page': { component: {} } },
      sidebarLists: { probe: list },
      ribbonCount: { probe: count }
    })
    const slots = slotsOf([part])
    expect(slots.sidebarLists).toEqual([['probe', list]])
    expect(slots.ribbonCounts).toEqual({ probe: count })
    // Eine Nutzer-Erweiterung mit Ribbon-Bereichen aus ihrem Manifest (erweiterungen/29).
    const user = defineRendererPlugin(userProbe(mitRibbon), {
      pages: { uebersicht: { component: {} } },
      sidebarLists: { liste: list }
    })
    expect(slotsOf([user]).sidebarLists).toEqual([['notiz-stapel.liste', list]])
    defineRendererPlugin(ribbonProbe, {
      pages: { 'probe-page': { component: {} } },
      // @ts-expect-error Eine Liste gehört zu einem Ribbon-Bereich der Erweiterung.
      sidebarLists: { inbox: list }
    })
  })

  it('der eigene Abschnitt in den Einstellungen (erweiterungen/29): je `id` einer, aus dem Renderer-Teil', () => {
    const section = { name: 'Abschnitt' }
    const other = { name: 'Andere' }
    const one = defineRendererPlugin(probe, { pages: {}, settingsSections: { probe: section } })
    const two = defineRendererPlugin(definePlugin({ ...probe, id: 'zwei' }), {
      pages: {},
      settingsSections: { zwei: other }
    })
    expect(slotsOf([one, two]).settingsSections).toEqual({ probe: section, zwei: other })
    expect(slotsOf([defineRendererPlugin(probe, { pages: {} })]).settingsSections).toEqual({})
    // @ts-expect-error Nur der eigene Schlüssel.
    defineRendererPlugin(probe, { pages: {}, settingsSections: { fremd: section } })
  })

  it('der Abschnitt der eigenen Gruppe in den Einstellungen: unter der `id`, als Lader', () => {
    const load = async () => ({ default: {} })
    expect(slotsOf([defineRendererPlugin(probe, { pages: {}, settingsGroup: load })]).settingsGroups).toEqual({
      probe: load
    })
    expect(slotsOf([defineRendererPlugin(probe, { pages: {} })]).settingsGroups).toEqual({})
  })

  it('der Stapel der Autopiloten (workflows/90): der der ersten Erweiterung, die einen bietet, als Lader', () => {
    const load = async () => ({ default: {} })
    const part = defineRendererPlugin(probe, { pages: {}, autopilotStack: load })
    expect(slotsOf([defineRendererPlugin(probe, { pages: {} }), part]).autopilotStack).toBe(load)
    expect(slotsOf([]).autopilotStack).toBeUndefined()
  })

  it('ein Teil ohne Beiträge trägt nichts bei; von den Kern-Erweiterungen von heute Git und die Inbox', () => {
    expect(slotsOf([defineRendererPlugin(probe, { pages: {} })]).statusItems).toEqual([])
    expect(slotsOf([defineRendererPlugin(probe, { pages: {} })]).rightBars).toEqual([])
    // Branch und Zustand von Git (architecture/130) vor dem Wort der Inbox, solange ihre Zustellung pausiert (erweiterungen/08).
    expect(slotsOf(Object.values(rendererPlugins)).statusItems).toHaveLength(2)
    expect(slotsOf(Object.values(rendererPlugins)).rightBars).toHaveLength(1)
  })
})
