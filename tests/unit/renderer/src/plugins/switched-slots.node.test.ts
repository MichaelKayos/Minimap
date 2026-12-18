/**
 * Die Behälter des Rahmens folgen dem Schalter der Liste (erweiterungen/08, Q11): Geht eine Erweiterung aus, sind
 * ihre Beiträge (Stores, die folgen; Suche; Fußzeile; Einstellungen; Liste und Zähler der Seitenleiste; Hinweise
 * über „Alle Sessions“; Agenten der Workflows) ohne Neustart weg; geht sie an, sind sie wieder da.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, onScopeDispose } from 'vue'
import { fakeApi } from '../../../api-module'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { switchedFollowers } from '@src/renderer/src/composables/use-followers'
import { useRibbonLayout } from '@src/renderer/src/composables/use-ribbon-layout'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Behälter des Rahmens mit dem Schalter der Liste (erweiterungen/08)', () => {
  it('abgeschaltet sind die Beiträge der Inbox weg, eingeschaltet wieder da, ohne Neustart', async () => {
    providePluginSlots()
    const slots = usePluginSlotsStore()
    const filled = () => ({
      followers: slots.followers.map(([id]) => id),
      sources: slots.searchSources.length,
      status: slots.statusItems.length,
      settings: slots.folderSettings.length,
      stdio: slots.stdioSettings.length,
      lists: slots.sidebarLists.map(([area]) => area),
      counts: Object.keys(slots.counts),
      overview: slots.sessionOverviewItems.length,
      agents: slots.agentProfilesOf !== undefined
    })
    // Die Worktrees tragen ebenso bei (erweiterungen/08): eine Quelle, Liste und Zähler ihres Bereichs; die
    // Interaktionsseiten ihren Store.
    const on = {
      followers: ['inbox', 'interactions'],
      sources: 2,
      status: 1,
      settings: 1,
      stdio: 1,
      lists: ['inbox', 'worktrees'],
      counts: ['inbox', 'worktrees'],
      overview: 1,
      agents: true
    }
    expect(filled()).toEqual(on)

    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    expect(filled()).toEqual({
      followers: ['interactions'],
      sources: 1,
      status: 0,
      settings: 0,
      stdio: 0,
      lists: ['worktrees'],
      counts: ['worktrees'],
      overview: 0,
      agents: false
    })

    usePluginStates().setEnabled('inbox', true)
    await nextTick()
    expect(filled()).toEqual(on)
  })
})

describe('Worktrees mit dem Schalter der Liste (erweiterungen/08, nur die Verwaltung)', () => {
  it('abgeschaltet sind Liste, Zähler, Suche, Rückfragen, Hinweise am Ticket und Ansicht weg, ohne Neustart', async () => {
    providePluginSlots()
    const slots = usePluginSlotsStore()
    const filled = () => ({
      lists: slots.sidebarLists.map(([area]) => area).includes('worktrees'),
      counts: Object.keys(slots.counts).includes('worktrees'),
      sources: slots.searchSources.length,
      dialogs: slots.dialogs.length,
      hints: slots.ticketHints.length,
      view: slots.worktreeView !== undefined
    })
    const on = { lists: true, counts: true, sources: 2, dialogs: 1, hints: 1, view: true }
    expect(filled()).toEqual(on)

    usePluginStates().setEnabled('worktrees', false)
    await nextTick()
    expect(filled()).toEqual({ lists: false, counts: false, sources: 1, dialogs: 0, hints: 0, view: false })

    usePluginStates().setEnabled('worktrees', true)
    await nextTick()
    expect(filled()).toEqual(on)
  })

  it('der Ribbon-Bereich Worktrees steht abgeschaltet nicht im Ribbon', async () => {
    const layout = useRibbonLayout()
    expect(layout.order.value).toContain('worktrees')
    usePluginStates().setEnabled('worktrees', false)
    await nextTick()
    expect(layout.visible.value).not.toContain('worktrees')
  })
})

describe('Interaktionsseiten mit dem Schalter der Liste', () => {
  it('abgeschaltet folgt ihr Store nicht mehr und „Entscheidungen“ steht nicht über dem Raster, ohne Neustart', async () => {
    providePluginSlots()
    const slots = usePluginSlotsStore()
    const filled = () => ({
      follows: slots.followers.some(([id]) => id === 'interactions'),
      buttons: slots.overviewButtons.length
    })
    expect(filled()).toEqual({ follows: true, buttons: 1 })

    usePluginStates().setEnabled('interactions', false)
    await nextTick()
    expect(filled()).toEqual({ follows: false, buttons: 0 })

    usePluginStates().setEnabled('interactions', true)
    await nextTick()
    expect(filled()).toEqual({ follows: true, buttons: 1 })
  })
})

describe('Ribbon-Bereich einer abgeschalteten Erweiterung (erweiterungen/08)', () => {
  it('steht nicht im Ribbon; eingeschaltet ist er zurück', async () => {
    const layout = useRibbonLayout()
    expect(layout.order.value).toContain('inbox')

    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    expect(layout.order.value).not.toContain('inbox')
    expect(layout.visible.value).not.toContain('inbox')

    usePluginStates().setEnabled('inbox', true)
    await nextTick()
    expect(layout.order.value).toContain('inbox')
  })
})

describe('Stores der Erweiterungen folgen nur, solange sie laufen (`switchedFollowers`)', () => {
  it('geht eine aus, enden ihre Stores; geht sie an, folgen sie neu; mit dem Bereich enden alle', async () => {
    const { ref } = await import('vue')
    const running = ref<readonly string[]>(['a', 'b'])
    const ended = vi.fn()
    const follow = vi.fn((id: string) => onScopeDispose(() => ended(id)))
    const make = (id: string) => () => [{ follow: () => follow(id) }]
    const owner = effectScope()
    owner.run(() => switchedFollowers(() => running.value.map((id) => [id, make(id)] as const)).follow())
    expect(follow.mock.calls).toEqual([['a'], ['b']])

    running.value = ['b']
    await nextTick()
    expect(ended.mock.calls).toEqual([['a']])

    running.value = ['a', 'b']
    await nextTick()
    expect(follow.mock.calls).toEqual([['a'], ['b'], ['a']])

    owner.stop()
    expect(ended.mock.calls).toEqual([['a'], ['b'], ['a']])
  })
})
