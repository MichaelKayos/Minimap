/**
 * „Entscheidungen“ über dem Raster (agent-driven-interactions/04): ein Beitrag der Erweiterung Interaktionsseiten
 * (`overviewButtons`), eingesetzt von `OverviewTop.vue`; ohne die Erweiterung fehlt er.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import OverviewTop from '@src/renderer/src/components/sessions/OverviewTop.vue'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

describe('Knopf „Entscheidungen“ über dem Raster', () => {
  it('zeigt „Entscheidungen“ nur mit Custom-Fragen, die Zahl offener mit ihrem Wort (agent-driven-interactions/04)', async () => {
    const question = {
      id: 'q',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    }
    const api = createFakeApi()
    api.answer(interactions.items, () => [
      { interactionId: 'i1', version: 1, sessionId: sid('s1'), state: 'pending', question },
      {
        interactionId: 'i2',
        version: 1,
        sessionId: sid('s1'),
        state: 'answered',
        question,
        sent: { kind: 'answer', optionId: 'a', delivery: 'delivered' }
      }
    ])
    const { wrapper } = mountWithApp(OverviewTop, {
      props: { tableMode: false, counts: [], showCounts: false, statusFilter: [] },
      api
    })
    // Dem Hauptprozess folgt der Store mit der Umgebung (`followers` der Erweiterung), nicht mit der Übersicht; den
    // Knopf bringt die Erweiterung Interaktionsseiten (`overviewButtons`).
    const decisions = () => wrapper.findAll('.list-buttons button').find((one) => one.text().includes('Entscheidungen'))
    await flushPromises()
    expect(decisions()).toBeUndefined()
    useInteractionsStore().follow()
    await flushPromises()
    const button = decisions()
    expect(button?.text().trim()).toBe('Entscheidungen · 1 offen')
    await button!.trigger('click')
    expect(wrapper.emitted('list')).toEqual([['decisions']])
    useInteractionsStore().items = useInteractionsStore().items.filter((item) => item.state !== 'pending')
    await flushPromises()
    expect(decisions()?.text().trim()).toBe('Entscheidungen')
  })

  it('ohne die Erweiterung Interaktionsseiten kein „Entscheidungen“, auch mit Custom-Fragen', async () => {
    const api = createFakeApi()
    api.answer(interactions.items, () => [
      { interactionId: 'i1', version: 1, sessionId: sid('s1'), state: 'pending', question: { id: 'q', options: [] } }
    ])
    const { wrapper } = mountWithApp(OverviewTop, {
      props: { tableMode: false, counts: [], showCounts: false, statusFilter: [] },
      api
    })
    useInteractionsStore().follow()
    usePluginStates().setEnabled('interactions', false)
    await flushPromises()
    expect(wrapper.text()).not.toContain('Entscheidungen')
  })
})
