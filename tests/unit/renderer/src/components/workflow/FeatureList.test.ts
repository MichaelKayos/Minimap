import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { feature, snapshot } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import FeatureList from '@src/renderer/src/components/workflow/FeatureList.vue'
import { openBoard, standardTickets } from './workflow-fixture'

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
  useWorkflowNavigationStore().showFeatures()
  await flushPromises()
  return { ...result, workflow }
}

const rows = (wrapper: VueWrapper) => wrapper.findAll('button.feature-row')

describe('FeatureList: Rechtsklick-Menü', () => {
  const entries = () => [...document.querySelectorAll<HTMLButtonElement>('.context-menu [role="menuitem"]')]

  it('öffnet das Board, startet eine Session im Feature und bearbeitet es, ohne die Ansicht zu wechseln', async () => {
    const { wrapper, workflow } = await mountList()
    const start = vi.spyOn(useWorkflowBoardStore(), 'startBoardSession').mockResolvedValue()
    await rows(wrapper)[0]!.trigger('contextmenu', { clientX: 40, clientY: 40 })
    expect(entries().map((entry) => entry.textContent?.trim())).toEqual([
      'Board öffnen',
      'Neue Session in diesem Feature',
      'Arbeitsstand mit PR anlegen',
      'Feature bearbeiten …',
      'Als Fastlane markieren',
      'Epic …',
      // Ordnen (workflow-board/61); hier die einzige Zeile, beide gesperrt.
      'Nach obenAlt+↑',
      'Nach untenAlt+↓'
    ])
    expect(rows(wrapper)[0]!.classes()).toContain('menu-open')
    entries()[1]!.click()
    expect(start).toHaveBeenCalledWith('alpha')

    await rows(wrapper)[0]!.trigger('contextmenu', { clientX: 40, clientY: 40 })
    entries()[3]!.click()
    await flushPromises()
    expect(workflow.view).toBe('features')
    expect(workflow.featureId).toBe('alpha')
    expect(useWorkflowDialogsStore().current?.kind === 'edit-feature').toBe(true)
  })

  it('öffnet sich mit Umschalt+F10 an der Zeile; Esc gibt den Fokus zurück', async () => {
    const { wrapper } = await mountList()
    const row = rows(wrapper)[0]!
    ;(row.element as HTMLElement).focus()
    await row.trigger('keydown', { key: 'F10', shiftKey: true })
    expect(entries()).toHaveLength(8)
    entries()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(entries()).toHaveLength(0)
    expect(document.activeElement).toBe(row.element)
  })

  it('öffnet dasselbe Menü über den ⋯-Knopf neben der Zeile; Esc gibt ihm den Fokus zurück', async () => {
    const { wrapper } = await mountList()
    const more = wrapper.findAll('button.row-more')[0]!
    expect(more.attributes('aria-haspopup')).toBe('menu')
    expect(more.attributes('aria-expanded')).toBe('false')
    expect(more.element.closest('.feature-row')).toBeNull()
    ;(more.element as HTMLElement).focus()
    await more.trigger('click')
    expect(entries()).toHaveLength(8)
    expect(more.attributes('aria-expanded')).toBe('true')
    entries()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(entries()).toHaveLength(0)
    expect(document.activeElement).toBe(more.element)
  })
})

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
    expect(rows(wrapper)[1]!.get('.quiet-badge').text()).toBe('Eingestellt')
  })

  it('ohne eingestellte Features kein Schalter; sind alle eingestellt, sagt die Liste es', async () => {
    const none = await mountList({ features: [alpha] })
    expect(none.wrapper.find('label.toggle').exists()).toBe(false)
    const all = await mountList({ features: [beta] })
    expect(all.wrapper.get('p.empty').text()).toContain('eingestellt')
  })

  it('sucht, Enter öffnet den ersten Treffer', async () => {
    const { wrapper, workflow } = await mountList({
      features: [alpha, feature({ id: 'gamma', title: 'Gamma', path: '.scratch/gamma' })]
    })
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

  it('trägt keinen Knopf „Interview“; ein Interview beginnt im Studio (erweiterungen/31, Entscheidung 5)', async () => {
    const { wrapper } = await mountList()
    expect(wrapper.find('[data-ideate-backlog]').exists()).toBe(false)
    expect(wrapper.findAll('.actions button').map((button) => button.text())).not.toContain('Idee ausarbeiten')
  })

  it('Strg+F setzt den Fokus in die Suche', async () => {
    const { wrapper } = await mountList()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true }))
    expect(document.activeElement).toBe(wrapper.get('input[type="search"]').element)
  })

  it('„Neues Epic“ und „Neues Feature“ öffnen ihre Dialoge, „Workflow konfigurieren“ die Einstellungen bei Workflow › Board; ohne „Zurück“ (das ist die Seitenleiste)', async () => {
    const { wrapper } = await mountList()
    expect(wrapper.get('[data-work-package]').text()).toBe('Arbeitspaket')
    const buttons = wrapper.findAll(
      '.actions button:not([data-work-package]):not([data-ideate-backlog]):not([data-open-costs]):not([aria-haspopup])'
    )
    expect(buttons.map((button) => button.text())).toEqual(['Workflow konfigurieren', 'Neues Epic', 'Neues Feature'])
    await buttons[0]!.trigger('click')
    await flushPromises()
    // Kein Dialog mehr (app-rahmen/90): die Seite Einstellungen beim Abschnitt Board.
    expect(useWorkflowDialogsStore().current).toBeUndefined()
    expect(useViewStore().page).toBe('settings')
    expect(useSettingsPageStore().section).toBe('workflow')
    await buttons[1]!.trigger('click')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'new' })
    useWorkflowDialogsStore().close()
    await buttons[2]!.trigger('click')
    expect(useWorkflowDialogsStore().current?.kind === 'new-feature').toBe(true)
    expect(wrapper.find('button.back').exists()).toBe(false)
  })

  it('„Kosten“ steht neben „Workflow konfigurieren“ und öffnet die Seite der Kosten (kosten/06)', async () => {
    const { wrapper } = await mountList()
    const actions = wrapper.findAll('.actions button').map((button) => button.text())
    expect(actions.indexOf('Kosten')).toBe(actions.indexOf('Workflow konfigurieren') - 1)
    await wrapper.get('[data-open-costs]').trigger('click')
    expect(useViewStore().view).toEqual({ kind: 'costs' })
  })

  it('ohne Features: der Weg hinein, bei fehlendem Ordner mit Hinweis', async () => {
    const { wrapper } = await mountList({ features: [], tickets: [] })
    const workflow = useWorkflowStateStore()
    workflow.snapshot = snapshot({ features: [], problem: 'missing' })
    await flushPromises()
    expect(wrapper.find('p.problem').exists()).toBe(false)
    expect(wrapper.get('.empty .hint').text()).toBeTruthy()
    await wrapper.get('.empty-action').trigger('click')
    expect(useWorkflowDialogsStore().current?.kind === 'new-feature').toBe(true)
  })

  it('nennt unlesbare Dateien als Fehler, höchstens drei beim Namen', async () => {
    const { wrapper, workflow } = await mountList()
    workflow.snapshot = snapshot({
      features: [alpha],
      tickets: standardTickets(),
      unreadable: ['a.md', 'b.md', 'c.md', 'd.md']
    })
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

  it('„⋯“ in der Kopfzeile öffnet „Anforderungen importieren …“ (workflow-board/62)', async () => {
    const { wrapper } = await mountList()
    await wrapper.get('.actions button[aria-label="Weitere Aktionen"]').trigger('click')
    await flushPromises()
    const item = wrapper.get('[role="menuitem"]')
    expect(item.text()).toBe('Anforderungen importieren …')
    await item.trigger('click')
    expect(useWorkflowDialogsStore().current).toEqual({ kind: 'import' })
  })
})
