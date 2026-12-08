import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { feature, snapshot } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import FeatureList from '../../../../../../src/renderer/src/components/workflow/FeatureList.vue'
import { openBoard, standardTickets } from '../../../../../../src/renderer/src/components/workflow/workflow-fixture'

const alpha = feature({ description: 'Erstes Feature.' })
const beta = feature({ id: 'beta', title: 'Beta', path: '.scratch/beta', sunset: true })
const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

async function mountList(options: Parameters<typeof openBoard>[0] = {}) {
  const result = mountWithApp(FeatureList, { attach: true })
  mounted.push(result.wrapper)
  const workflow = openBoard({ features: [alpha, beta], ...options })
  workflow.view = 'features'
  await flushPromises()
  return { ...result, workflow }
}

const rows = (wrapper: VueWrapper) => wrapper.findAll('button.feature-row')

describe('FeatureList', () => {
  it('zeigt je Feature Pfad, Beschreibung und Zähler; die Kopfzeile zählt', async () => {
    const { wrapper } = await mountList()
    expect(wrapper.get('.meta').text()).toContain('.scratch/')
    expect(rows(wrapper)).toHaveLength(1)
    const row = rows(wrapper)[0]!.text()
    expect(row).toContain('.scratch/alpha/')
    expect(row).toContain('Erstes Feature.')
    expect(row).toContain('2 offen')
    expect(row).toContain('1 blockiert')
    expect(row).toContain('1 geschlossen')
  })

  it('blendet Eingestellte aus, bis „Eingestellte zeigen“', async () => {
    const { wrapper } = await mountList()
    const toggle = wrapper.get('label.toggle')
    expect(toggle.text()).toContain('Eingestellte zeigen')
    await toggle.get('input').setValue(true)
    expect(rows(wrapper).map((row) => row.get('strong').text())).toEqual(['Alpha', 'Beta'])
    expect(rows(wrapper)[1]!.classes()).toContain('sunset')
    expect(rows(wrapper)[1]!.get('.badge').text()).toBe('Eingestellt')
  })

  it('ohne eingestellte Features kein Schalter; sind alle eingestellt, sagt die Liste es', async () => {
    const none = await mountList({ features: [alpha] })
    expect(none.wrapper.find('label.toggle').exists()).toBe(false)
    const all = await mountList({ features: [beta] })
    expect(all.wrapper.get('p.empty').text()).toContain('eingestellt')
  })

  it('sucht, Enter öffnet den ersten Treffer', async () => {
    const { wrapper, workflow } = await mountList({ features: [alpha, feature({ id: 'gamma', title: 'Gamma', path: '.scratch/gamma' })] })
    const search = wrapper.get('input[type="search"]')
    await search.setValue('gam')
    expect(wrapper.get('#feature-list-heading').text()).toBe('1 von 2 Features')
    expect(rows(wrapper).map((row) => row.get('strong').text())).toEqual(['Gamma'])
    await search.trigger('keydown', { key: 'Enter' })
    expect(workflow.view).toBe('board')
    expect(workflow.featureId).toBe('gamma')
  })

  it('ohne Treffer nennt sie die Suche', async () => {
    const { wrapper } = await mountList()
    await wrapper.get('input[type="search"]').setValue('xyz')
    expect(wrapper.get('p.empty').text()).toBe('Kein Feature passt zu „xyz“.')
  })

  it('ein Klick öffnet das Board', async () => {
    const { wrapper, workflow } = await mountList()
    await rows(wrapper)[0]!.trigger('click')
    expect(workflow.view).toBe('board')
    expect(workflow.featureId).toBe('alpha')
  })

  it('Strg+F setzt den Fokus in die Suche', async () => {
    const { wrapper } = await mountList()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true }))
    expect(document.activeElement).toBe(wrapper.get('input[type="search"]').element)
  })

  it('„Neues Feature“ und „Workflow konfigurieren“ öffnen ihre Dialoge; „Zurück“ meldet sich', async () => {
    const { wrapper, workflow } = await mountList()
    const buttons = wrapper.findAll('.actions button')
    await buttons[0]!.trigger('click')
    expect(workflow.configOpen).toBe(true)
    await buttons[1]!.trigger('click')
    expect(workflow.newFeatureOpen).toBe(true)
    await wrapper.get('button.back').trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
  })

  it('ohne Features: der Weg hinein, bei fehlendem Ordner mit Hinweis', async () => {
    const { wrapper } = await mountList({ features: [], tickets: [] })
    const workflow = useWorkflowStore()
    workflow.snapshot = snapshot({ features: [], problem: 'missing' })
    await flushPromises()
    expect(wrapper.find('p.problem').exists()).toBe(false)
    expect(wrapper.get('.empty .hint').text()).toBeTruthy()
    await wrapper.get('.empty-action').trigger('click')
    expect(workflow.newFeatureOpen).toBe(true)
  })

  it('nennt unlesbare Dateien als Fehler, höchstens drei beim Namen', async () => {
    const { wrapper, workflow } = await mountList()
    workflow.snapshot = snapshot({ features: [alpha], tickets: standardTickets(), unreadable: ['a.md', 'b.md', 'c.md', 'd.md'] })
    await flushPromises()
    const problem = wrapper.get('.problem.error')
    expect(problem.attributes('role')).toBe('alert')
    expect(problem.findAll('code').map((code) => code.text())).toEqual(['a.md', 'b.md', 'c.md'])
    expect(problem.text()).toContain('1')
  })

  it('wartet auf den ersten Stand', async () => {
    const result = mountWithApp(FeatureList)
    mounted.push(result.wrapper)
    expect(result.wrapper.findComponent({ name: 'LoadingNotice' }).exists()).toBe(true)
  })
})
