import { describe, expect, it } from 'vitest'
import OverviewTop from '@src/renderer/src/components/sessions/OverviewTop.vue'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useViewStore } from '@src/renderer/src/stores/view'
import { mountWithApp } from '@tests/unit/mount'

describe('OverviewTop', () => {
  it('der Knopf „Autopilot“ steht vor „Beendet“, der Zustand als Wort (always-on-agents/08)', async () => {
    const { wrapper } = mountWithApp(OverviewTop, {
      props: { tableMode: false, counts: [], showCounts: false, statusFilter: [] }
    })
    useAutopilotStore().view = {
      known: true,
      on: false,
      concurrency: 1,
      running: 0,
      trigger: { kind: 'set', column: 'ready' },
      starting: [],
      pickable: [],
      held: [],
      claimed: [],
      stuck: [],
      runs: []
    }
    await wrapper.vm.$nextTick()
    const buttons = wrapper.findAll('.list-buttons button').map((one) => one.text().replace(/\s+/g, ' ').trim())
    // Davor „Workspace“ und der Pfeil zur Workspace-Auswahl (ohne Text).
    expect(buttons).toEqual(['Workspace', '', 'Autopilot aus', 'Kosten', 'Beendet (0)', 'Archiv (0)'])
  })

  it('„Kosten“ öffnet die Seite der Kosten; Beträge stehen nur dort (kosten/06)', async () => {
    const { wrapper } = mountWithApp(OverviewTop, {
      props: { tableMode: false, counts: [], showCounts: false, statusFilter: [] }
    })
    await wrapper.get('[data-open-costs]').trigger('click')
    expect(useViewStore().view).toEqual({ kind: 'costs' })
    expect(wrapper.text()).not.toContain('$')
  })
})
