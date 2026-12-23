import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfig, WorkflowConfigState } from '@src/shared/workflow/model'
import { mountWithApp } from '@tests/unit/mount'
import type { FakeApi } from '@tests/unit/fake-api'
import { snapshot } from '@tests/unit/builders'
import { gameEpics, gameFeatures, gameTickets } from '@tests/unit/game-repo.testutil'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import FeatureList from '@src/renderer/src/components/workflow/FeatureList.vue'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const base: WorkflowConfig = { ...defaultConfig(titles, 'a', 'b', 'c'), epics: gameEpics, looseFeatures: [] }
const state = (config: WorkflowConfig, source: 'repo' | 'local' = 'repo'): WorkflowConfigState =>
  ({ config, source, hash: 'h' }) as WorkflowConfigState
const mounted: VueWrapper[] = []

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

async function mountList(source: 'repo' | 'local' = 'repo') {
  const result = mountWithApp(FeatureList, { attach: true, props: { environmentPath: 'C:/a' } })
  mounted.push(result.wrapper)
  const workflow = useWorkflowStateStore()
  workflow.useConfigState(state(base, source))
  workflow.snapshot = snapshot({ features: gameFeatures, tickets: gameTickets })
  result.api.workflow.saveConfig.mockImplementation(({ config }) =>
    Promise.resolve({ kind: 'saved', state: state(config as WorkflowConfig, source) })
  )
  useWorkflowNavigationStore().showFeatures()
  await flushPromises()
  return { ...result, workflow }
}

const epicIds = (wrapper: VueWrapper) => wrapper.findAll('[data-epic]').map((card) => card.attributes('data-epic'))
const featureIds = (wrapper: VueWrapper) =>
  wrapper.findAll('[data-feature]').map((row) => row.attributes('data-feature'))
const epic = (wrapper: VueWrapper, id: string) => wrapper.get(`[data-epic="${id}"]`)
const feature = (wrapper: VueWrapper, id: string) => wrapper.get(`[data-feature="${id}"]`)
const saved = (api: FakeApi) => api.workflow.saveConfig.mock.calls.map(([input]) => input.config)
const entries = () => [...document.querySelectorAll<HTMLButtonElement>('.context-menu [role="menuitem"]')]
const entry = (command: string) => entries().find((one) => one.dataset['command'] === command)
const status = (wrapper: VueWrapper) => wrapper.findAll('[role="status"]').map((one) => one.text())

/** Zieht die Zeile `id` auf die untere Hälfte von `onto` und legt sie ab. */
async function drag(wrapper: VueWrapper, id: string, onto: string) {
  const item = (one: string) => feature(wrapper, one).element.closest('li')!
  item(id).dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
  await new Promise((resolve) => requestAnimationFrame(resolve))
  item(onto).dispatchEvent(new MouseEvent('dragover', { bubbles: true, cancelable: true, clientY: 1 }))
  item(id).dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }))
  await flushPromises()
}

async function press(target: ReturnType<VueWrapper['get']>, key: 'ArrowUp' | 'ArrowDown') {
  ;(target.element as HTMLElement).focus()
  await target.trigger('keydown', { key, altKey: true })
  await flushPromises()
}

describe('Epics ordnen (workflow-board/61)', () => {
  it('Alt+↓ an der Epic-Karte schreibt nur die Liste epics; der Fokus bleibt auf der Karte', async () => {
    const { wrapper, api } = await mountList()
    await press(epic(wrapper, 'farm'), 'ArrowDown')
    expect(saved(api)).toHaveLength(1)
    expect(saved(api)[0]!.epics.map(({ id }) => id)).toEqual([
      'welt',
      'farm',
      ...gameEpics.slice(2).map(({ id }) => id)
    ])
    expect(saved(api)[0]!.looseFeatures).toEqual([])
    expect(epicIds(wrapper).slice(0, 2)).toEqual(['welt', 'farm'])
    expect(document.activeElement).toBe(epic(wrapper, 'farm').element)
    expect(status(wrapper)).toContain('Farm und Wirtschaft: Position 2 von 7')
  })

  it('bietet „Nach oben“ und „Nach unten“ mit Alt+↑/↓ im Menü; am Rand gesperrt, ohne Eintrag nicht', async () => {
    const { wrapper, api } = await mountList()
    await epic(wrapper, 'farm').trigger('contextmenu', { clientX: 20, clientY: 20 })
    expect(entry('epic-move-up')?.getAttribute('aria-disabled')).toBe('true')
    expect(entry('epic-move-down')?.textContent).toBe('Nach untenAlt+↓')
    entry('epic-move-down')!.click()
    await flushPromises()
    expect(saved(api)[0]!.epics[1]!.id).toBe('farm')
    expect(document.activeElement).toBe(epic(wrapper, 'farm').element)

    await epic(wrapper, 'aussenwelt').trigger('contextmenu', { clientX: 20, clientY: 20 })
    expect(entry('epic-move-up')).toBeUndefined()
    expect(entry('epic-move-down')).toBeUndefined()
    expect(epic(wrapper, 'aussenwelt').attributes('draggable')).toBeUndefined()
    expect(epic(wrapper, 'welt').attributes('draggable')).toBe('true')
  })

  it('springt zurück und nennt den Grund, wenn sich die Konfiguration inzwischen geändert hat', async () => {
    const { wrapper, api } = await mountList()
    api.workflow.saveConfig.mockResolvedValue({ kind: 'changed', state: state(base) })
    await press(epic(wrapper, 'farm'), 'ArrowDown')
    expect(epicIds(wrapper).slice(0, 2)).toEqual(['farm', 'welt'])
    expect(useNoticesStore().notice?.text).toBe(
      'Reihenfolge nicht gespeichert: Die Konfiguration wurde inzwischen geändert.'
    )
    expect(document.activeElement).toBe(epic(wrapper, 'farm').element)
  })

  it('zieht eine Epic-Karte: die anderen machen Platz, erst das Ablegen schreibt', async () => {
    const { wrapper, api } = await mountList()
    const item = (id: string) => epic(wrapper, id).element.closest('li')!
    item('farm').dispatchEvent(new Event('dragstart', { bubbles: true }))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const over = new MouseEvent('dragover', { bubbles: true, cancelable: true, clientY: 1 })
    item('welt').dispatchEvent(over)
    await flushPromises()
    expect(over.defaultPrevented).toBe(true)
    expect(epicIds(wrapper).slice(0, 2)).toEqual(['welt', 'farm'])
    expect(item('farm').dataset['lifted']).toBe('true')
    expect(saved(api)).toHaveLength(0)
    item('farm').dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }))
    await flushPromises()
    expect(
      saved(api)[0]!
        .epics.slice(0, 2)
        .map(({ id }) => id)
    ).toEqual(['welt', 'farm'])
  })

  it('nimmt das Ziehen ohne Ablegen zurück', async () => {
    const { wrapper, api } = await mountList()
    const item = (id: string) => epic(wrapper, id).element.closest('li')!
    item('farm').dispatchEvent(new Event('dragstart', { bubbles: true }))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    item('welt').dispatchEvent(new MouseEvent('dragover', { bubbles: true, cancelable: true, clientY: 1 }))
    item('farm').dispatchEvent(new Event('dragend', { bubbles: true }))
    await flushPromises()
    expect(epicIds(wrapper).slice(0, 2)).toEqual(['farm', 'welt'])
    expect(saved(api)).toHaveLength(0)
  })
})

describe('Features ordnen (workflow-board/61)', () => {
  it('Alt+↑ unter „Weitere Features“ schreibt nur looseFeatures; der Fokus bleibt', async () => {
    const { wrapper, api } = await mountList()
    expect(featureIds(wrapper)).toEqual(['ideen', 'notizen'])
    await press(feature(wrapper, 'notizen'), 'ArrowUp')
    expect(saved(api)).toEqual([{ ...base, looseFeatures: ['notizen', 'ideen'] }])
    expect(featureIds(wrapper)).toEqual(['notizen', 'ideen'])
    expect(document.activeElement).toBe(feature(wrapper, 'notizen').element)
    expect(status(wrapper)).toContain('Notizen: Position 1 von 2')
  })

  it('im geöffneten Epic: „Nach unten“ schreibt nur die features dieses Epics', async () => {
    const { wrapper, api } = await mountList()
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    expect(featureIds(wrapper)).toEqual(['dorf', 'hoehlen', 'karte', 'wege', 'wetter'])
    await wrapper.get('button.row-more[aria-label="Aktionen für Dorf"]').trigger('click')
    expect(entry('feature-move-up')?.getAttribute('aria-disabled')).toBe('true')
    entry('feature-move-down')!.click()
    await flushPromises()
    const welt = { ...gameEpics[1]!, features: ['hoehlen', 'dorf', 'karte', 'wege', 'wetter'] }
    expect(saved(api)).toEqual([{ ...base, epics: base.epics.map((one) => (one.id === 'welt' ? welt : one)) }])
  })

  it('zieht eine Zeile unter „Weitere Features“: das Ablegen schreibt nur looseFeatures', async () => {
    const { wrapper, api } = await mountList()
    await drag(wrapper, 'ideen', 'notizen')
    expect(featureIds(wrapper)).toEqual(['notizen', 'ideen'])
    expect(saved(api)).toEqual([{ ...base, looseFeatures: ['notizen', 'ideen'] }])
  })

  it('zieht eine Zeile im geöffneten Epic: das Ablegen schreibt nur die features dieses Epics', async () => {
    const { wrapper, api } = await mountList()
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    await drag(wrapper, 'dorf', 'hoehlen')
    const welt = { ...gameEpics[1]!, features: ['hoehlen', 'dorf', 'karte', 'wege', 'wetter'] }
    expect(saved(api)).toEqual([{ ...base, epics: base.epics.map((one) => (one.id === 'welt' ? welt : one)) }])
  })

  it('zwei schnelle Bewegungen, die erste abgelehnt: die zweite fällt still weg, die Folge ist die gespeicherte', async () => {
    const { wrapper, api } = await mountList()
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    // Die erste Antwort kommt erst, wenn die zweite Bewegung schon wartet.
    let refuse!: () => void
    api.workflow.saveConfig.mockImplementationOnce(
      () => new Promise((resolve) => (refuse = () => resolve({ kind: 'changed', state: state(base) })))
    )
    const row = feature(wrapper, 'dorf')
    ;(row.element as HTMLElement).focus()
    await row.trigger('keydown', { key: 'ArrowDown', altKey: true })
    await row.trigger('keydown', { key: 'ArrowDown', altKey: true })
    expect(featureIds(wrapper).slice(0, 3)).toEqual(['hoehlen', 'karte', 'dorf'])
    refuse()
    await flushPromises()
    expect(saved(api)).toHaveLength(1)
    expect(featureIds(wrapper)).toEqual(['dorf', 'hoehlen', 'karte', 'wege', 'wetter'])
    expect(useNoticesStore().notice?.text).toBe(
      'Reihenfolge nicht gespeichert: Die Konfiguration wurde inzwischen geändert.'
    )
  })

  it('bei aktiver Suche: kein Ziehen, keine Einträge, Alt+↓ tut nichts', async () => {
    const { wrapper, api } = await mountList()
    useWorkflowNavigationStore().showEpic('welt')
    useWorkflowNavigationStore().featureQuery = 'e'
    await flushPromises()
    const row = feature(wrapper, 'wege')
    expect(row.attributes('draggable')).toBeUndefined()
    const start = new Event('dragstart', { bubbles: true, cancelable: true })
    row.element.closest('li')!.dispatchEvent(start)
    expect(start.defaultPrevented).toBe(true)
    await drag(wrapper, 'wege', 'karte')
    await press(row, 'ArrowDown')
    await row.trigger('contextmenu', { clientX: 20, clientY: 20 })
    expect(entry('feature-move-down')).toBeUndefined()
    expect(saved(api)).toHaveLength(0)
  })
})

describe('„lokal gespeichert“ (workflow-board/61, Q93)', () => {
  it('steht neben der Reihenfolge, wenn es keine .minimap/workflow.json gibt', async () => {
    const { wrapper } = await mountList('local')
    expect(wrapper.findAll('.local-order').map((one) => one.text())).toEqual(['lokal gespeichert', 'lokal gespeichert'])
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    expect(wrapper.findAll('.local-order').map((one) => one.text())).toEqual(['lokal gespeichert'])
  })

  it('fehlt mit .minimap/workflow.json', async () => {
    const { wrapper } = await mountList('repo')
    expect(wrapper.find('.local-order').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('lokal gespeichert')
  })
})
