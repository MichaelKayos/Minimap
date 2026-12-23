import { describe, expect, it } from 'vitest'
import type { AutopilotScope } from '@src/shared/autopilot/config'
import AutopilotFeaturePick from '@src/renderer/src/components/autopilot/AutopilotFeaturePick.vue'
import { feature } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

const features = [
  feature({ id: 'kosten', title: 'Kosten', epic: 'agentic' }),
  feature({ id: 'dreaming', title: 'Dreaming', epic: 'agentic' }),
  feature({ id: 'terminal', title: 'Terminal' })
]
const epics = [{ id: 'agentic', title: 'Agentic Development', description: '', features: [] }]

const picked = (ids: string[], epicIds: string[] = []): AutopilotScope => ({
  kind: 'picked',
  features: ids,
  epics: epicIds
})

function mountPick(scope: AutopilotScope, waiting?: { count: number; column: string }) {
  return mountWithApp(AutopilotFeaturePick, { props: { scope, features, epics, waiting } }).wrapper
}

const squash = (text: string): string => text.replace(/\s+/g, ' ').trim()
const labels = (wrapper: ReturnType<typeof mountPick>): string[] =>
  wrapper.findAll('.pick-list label').map((one) => squash(one.text()))

describe('Auswahl der Features im Abschnitt Autopilot der Einstellungen', () => {
  it('zeigt „n ausgewählt · m in Spalte“ neben der Suche', () => {
    const wrapper = mountPick(picked(['kosten']), { count: 3, column: 'Ready' })
    expect(squash(wrapper.get('.pick-count').text())).toBe('1 ausgewählt · 3 in Ready')
  })

  it('ohne Auslöserspalte nur „n ausgewählt“', () => {
    expect(
      squash(
        mountPick(picked([], ['agentic']))
          .get('.pick-count')
          .text()
      )
    ).toBe('2 ausgewählt')
  })

  it('gruppiert nach Epic, Features ohne Epic zuletzt', () => {
    const wrapper = mountPick(picked([]))
    expect(wrapper.findAll('.pick-group').map((one) => one.text())).toEqual(['Epic', 'Ohne Epic'])
    expect(labels(wrapper)).toEqual(['Agentic Development', 'Dreaming', 'Kosten', 'Terminal'])
  })

  it('ein gewähltes Epic hakt seine Features an', () => {
    const wrapper = mountPick(picked([], ['agentic']))
    const checked = wrapper
      .findAll('.pick-list label')
      .filter((one) => (one.get('input').element as HTMLInputElement).checked)
    expect(checked.map((one) => squash(one.text()))).toEqual(['Agentic Development', 'Dreaming', 'Kosten'])
  })

  it('ein Feature anhaken meldet den neuen Geltungsbereich', async () => {
    const wrapper = mountPick(picked([]))
    const terminal = wrapper.findAll('.pick-list label').find((one) => one.text().includes('Terminal'))!
    await terminal.get('input').setValue(true)
    expect(wrapper.emitted('change')).toEqual([[picked(['terminal'])]])
  })

  it('ein Feature im gewählten Epic abwählen: Das Epic wird zur Auswahl der übrigen', async () => {
    const wrapper = mountPick(picked([], ['agentic']))
    const kosten = wrapper.findAll('.pick-list label').find((one) => one.text().includes('Kosten'))!
    await kosten.get('input').setValue(false)
    expect(wrapper.emitted('change')).toEqual([[picked(['dreaming'])]])
  })

  it('die Suche filtert; passt nichts, steht es da', async () => {
    const wrapper = mountPick(picked([]))
    await wrapper.get('.pick-search').setValue('term')
    expect(labels(wrapper)).toEqual(['Terminal'])
    await wrapper.get('.pick-search').setValue('nichts')
    expect(wrapper.get('.pick-list .empty').text()).toBe('Kein Feature passt.')
  })
})
