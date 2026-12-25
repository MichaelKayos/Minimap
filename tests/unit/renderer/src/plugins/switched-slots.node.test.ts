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
import { useCapabilitiesStore } from '@src/renderer/src/stores/capabilities'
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
      stdio: slots.stdioSettings.length,
      lists: slots.sidebarLists.map(([area]) => area),
      counts: Object.keys(slots.counts),
      overview: slots.sessionOverviewItems.length,
      // Die Agenten der Workflows kommen über die Fähigkeit `agent-directory` (erweiterungen/26).
      agents: useCapabilitiesStore().get('agent-directory') !== undefined
    })
    // Die Worktrees tragen ebenso bei (erweiterungen/08): eine Quelle; ihre Liste steht unter Arbeitsstände (M15, 74).
    // Der Systemmonitor bringt nur seine Liste (systemmonitor/04), das Studio Liste und Zähler (erweiterungen/36). Git (architecture/130, fest) trägt den Eintrag der
    // Fußzeile bei. Die Interaktionsseiten bringen ihren Store, die Canvas die Liste der Whiteboards.
    const on = {
      followers: ['design-studio', 'inbox', 'interactions', 'pull-requests'],
      sources: 2,
      status: 2,
      // Die Inbox hat seit app-rahmen/87 ihre eigene Gruppe der Einstellungen statt eines Verweises.
      stdio: 1,
      lists: ['studio', 'monitor', 'inbox', 'whiteboards', 'pull-requests'],
      counts: ['studio', 'inbox'],
      overview: 1,
      agents: true
    }
    expect(filled()).toEqual(on)

    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    expect(filled()).toEqual({
      followers: ['design-studio', 'interactions', 'pull-requests'],
      sources: 1,
      status: 1,
      stdio: 0,
      lists: ['studio', 'monitor', 'whiteboards', 'pull-requests'],
      counts: ['studio'],
      overview: 0,
      agents: false
    })

    usePluginStates().setEnabled('inbox', true)
    await nextTick()
    expect(filled()).toEqual(on)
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
