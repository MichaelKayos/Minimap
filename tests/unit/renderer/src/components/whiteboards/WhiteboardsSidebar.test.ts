import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import type { WhiteboardLibrary } from '@src/shared/contract/whiteboard-library'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWhiteboardEditorStore } from '@src/renderer/src/stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '@src/renderer/src/stores/whiteboard-overview'
import { useWhiteboardSideSearchStore } from '@src/renderer/src/stores/whiteboard-side-search'
import SidebarHeading from '@src/renderer/src/components/frame/SidebarHeading.vue'
import WhiteboardsPanel from '@src/renderer/src/components/whiteboards/WhiteboardsPanel.vue'

/** Boards im Baum, Suche, „Angeheftet“ in fester Höhe und der Name in der Kopfzeile (whiteboards/08). */

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ''
})

const library: WhiteboardLibrary = {
  scope: 'project',
  boards: [
    { id: 'plan', path: 'plan.canvas', name: 'Plan', archived: false, group: 'g-konzept' },
    { id: 'skizze', path: 'skizze.canvas', name: 'Skizze', archived: false, group: 'g-konzept' },
    { id: 'frei', path: 'frei.canvas', name: 'Frei', archived: false }
  ],
  groups: [
    { id: 'g-produkt', name: 'Produkt' },
    { id: 'g-konzept', name: 'Konzeption', parent: 'g-produkt' }
  ],
  templates: [],
  views: { 'g-konzept': { pinned: ['skizze'], order: [] } },
  truncated: false
}

function mount(shown = library) {
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.library, () => shown)
  const { wrapper } = mountWithApp(WhiteboardsPanel, { api, attach: true })
  mounted = wrapper
  return wrapper
}

type Wrapper = ReturnType<typeof mount>
const keys = (wrapper: Wrapper) => wrapper.findAll('li[data-key]').map((row) => row.attributes('data-key'))
const currentKeys = (wrapper: Wrapper) => wrapper.findAll('li[aria-current]').map((row) => row.attributes('data-key'))

describe('Boards im Gruppenbaum', () => {
  it('der Boardname öffnet den Editor und wählt die Gruppe; nur eine Zeile ist aktuell', async () => {
    const wrapper = mount()
    await flushPromises()

    await wrapper.get('li[data-key="board:plan"]').trigger('click')
    await flushPromises()

    expect(useWhiteboardLibraryStore().opened).toMatchObject({ path: 'plan.canvas', name: 'Plan' })
    expect(useWhiteboardOverviewStore().view).toBe('g-konzept')
    expect(useViewStore().page).toBe('whiteboards')
    expect(currentKeys(wrapper)).toEqual(['board:plan'])
    // In der Gruppe ist „Skizze“ angeheftet: Sie steht unter „Angeheftet“ und im Baum vorn.
    expect(keys(wrapper).filter((key) => key!.includes('skizze'))).toEqual(['pin:skizze', 'board:skizze'])
  })

  it('ist das offene Board angeheftet, ist nur seine Zeile unter „Angeheftet“ aktuell', async () => {
    const wrapper = mount()
    await flushPromises()

    await wrapper.get('li[data-key="board:skizze"]').trigger('click')
    await flushPromises()

    expect(currentKeys(wrapper)).toEqual(['pin:skizze'])
  })

  it('fragt das offene Board, bevor ein anderes aus dem Baum öffnet', async () => {
    const wrapper = mount()
    await flushPromises()
    const opened = useWhiteboardLibraryStore()
    opened.open({ scope: 'project', path: 'frei.canvas', name: 'Frei' })
    const answer = vi.fn(() => Promise.resolve(false))
    const unregister = useWhiteboardEditorStore().register(answer)

    await wrapper.get('li[data-key="board:plan"]').trigger('click')
    await flushPromises()

    expect(answer).toHaveBeenCalledTimes(1)
    expect(opened.opened?.path).toBe('frei.canvas')
    unregister()
  })
})

describe('„Angeheftet“ in fester Höhe', () => {
  it('hat leer und voll denselben Rahmen mit eigenem Rollen; das Wort für leer steht darin', async () => {
    const wrapper = mount()
    await flushPromises()
    const box = () => wrapper.get('[data-group="pinned"]')

    expect(box().classes()).toContain('fixed-rows')
    expect(box().attributes('style')).toContain('--rows: 2')
    expect(box().text()).toBe('Keine angeheftet')

    useWhiteboardOverviewStore().show('g-konzept')
    await flushPromises()
    expect(box().classes()).toContain('fixed-rows')
    expect(
      box()
        .findAll('li')
        .map((row) => row.attributes('data-key'))
    ).toEqual(['pin:skizze'])
    expect(wrapper.get('[data-group="groups"]').classes()).not.toContain('fixed-rows')
  })
})

describe('Suche in der Seitenleiste', () => {
  it('findet Boards und Gruppen auch in zugeklappten Zweigen; Escape schließt', async () => {
    const wrapper = mount()
    await flushPromises()
    useWhiteboardOverviewStore().toggle('g-produkt')
    const search = useWhiteboardSideSearchStore()
    search.toggle()
    await flushPromises()

    const field = wrapper.get('input[type="search"]')
    expect(document.activeElement).toBe(field.element)
    await field.setValue('kon')
    expect(wrapper.findAll('.side-section').map((head) => head.text())).toEqual(['Treffer'])
    expect(keys(wrapper)).toEqual(['group:g-konzept'])
    expect(wrapper.get('li[data-key="group:g-konzept"] .title').text()).toBe('Produkt / Konzeption')

    await field.setValue('xyz')
    expect(wrapper.text()).toContain('Keine Treffer')

    await field.trigger('keydown', { key: 'Escape' })
    expect(search.open).toBe(false)
    expect(wrapper.find('input[type="search"]').exists()).toBe(false)
  })

  it('Enter öffnet den ersten Treffer; eine Gruppe wird danach im Baum aufgedeckt', async () => {
    const wrapper = mount()
    await flushPromises()
    const overview = useWhiteboardOverviewStore()
    overview.toggle('g-produkt')
    useWhiteboardSideSearchStore().toggle()
    await flushPromises()

    const field = wrapper.get('input[type="search"]')
    await field.setValue('konz')
    await field.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(overview.view).toBe('g-konzept')
    expect(useWhiteboardSideSearchStore().open).toBe(false)
    expect(keys(wrapper)).toContain('group:g-konzept')
    expect(currentKeys(wrapper)).toEqual(['group:g-konzept'])
  })

  it('ein Board unter den Treffern öffnet in „Alle Whiteboards“', async () => {
    const wrapper = mount()
    await flushPromises()
    useWhiteboardSideSearchStore().toggle()
    await flushPromises()

    await wrapper.get('input[type="search"]').setValue('plan')
    await wrapper.get('li[data-key="board:plan"]').trigger('click')
    await flushPromises()

    expect(useWhiteboardLibraryStore().opened?.path).toBe('plan.canvas')
    expect(useWhiteboardOverviewStore().view).toBe('all')
  })
})

describe('Kopfzeile der Whiteboards', () => {
  /** Kopfzeile und Liste zusammen, verbunden wie in `SidePanel.vue`: Lupe und Weg zur Übersicht gibt die Liste. */
  const Host = defineComponent(() => {
    const list = ref<InstanceType<typeof WhiteboardsPanel>>()
    return () => [
      h(SidebarHeading, { area: 'whiteboards', search: list.value?.search, overviewLink: list.value?.overviewLink }),
      h(WhiteboardsPanel, { ref: list })
    ]
  })

  async function heading() {
    const api = createFakeApi()
    api.answer(contract.whiteboardLibrary.library, () => library)
    const { wrapper } = mountWithApp(Host, { api, attach: true })
    mounted = wrapper
    await flushPromises()
    return wrapper
  }

  it('die Lupe schaltet die Suche und sagt, ob sie offen ist', async () => {
    const wrapper = await heading()
    const lupe = wrapper.get('[data-action="search"]')
    expect(lupe.attributes()).toMatchObject({ 'aria-label': 'Whiteboards und Gruppen suchen', 'aria-pressed': 'false' })

    await lupe.trigger('click')
    expect(useWhiteboardSideSearchStore().open).toBe(true)
    expect(wrapper.get('[data-action="search"]').attributes('aria-pressed')).toBe('true')
  })

  it('aus dem Editor führt der Name nach der Rückfrage zu „Alle Whiteboards“', async () => {
    const wrapper = await heading()
    await useViewStore().navigate([{ type: 'page', kind: 'whiteboards' }])
    const overview = useWhiteboardOverviewStore()
    overview.show('g-konzept')
    const library = useWhiteboardLibraryStore()
    library.open({ scope: 'project', path: 'plan.canvas', name: 'Plan' })
    const answer = vi.fn(() => Promise.resolve(true))
    const unregister = useWhiteboardEditorStore().register(answer)
    await flushPromises()

    const name = wrapper.get('.heading-link')
    expect(name.attributes('aria-current')).toBeUndefined()
    expect(name.attributes('aria-label')).toBe('Zurück zu Whiteboards')
    await name.trigger('click')
    await flushPromises()

    expect(answer).toHaveBeenCalledTimes(1)
    expect(library.opened).toBeUndefined()
    expect(overview.view).toBe('all')
    expect(wrapper.get('.heading-link').attributes('aria-current')).toBe('page')
    unregister()
  })
})

it('gleichnamige Boards nennen in Baum, „Angeheftet“ und Suche ihren Ordner, auch vorgelesen', async () => {
  const twin = { id: 'zwei', path: 'docs/alt/plan.canvas', name: 'Plan', archived: false }
  const views = { all: { pinned: ['zwei'], order: [] } }
  const wrapper = mount({ ...library, boards: [...library.boards, twin], views })
  await flushPromises()
  const row = (key: string) => wrapper.get(`li[data-key="${key}"]`)
  for (const key of ['board:zwei', 'pin:zwei']) {
    expect(row(key).get('.meta').text()).toBe('docs/alt')
    expect(row(key).attributes('aria-label')).toBe('Plan, docs/alt')
  }
  expect(row('board:skizze').find('.meta').exists()).toBe(false)
  const search = useWhiteboardSideSearchStore()
  search.query = 'plan'
  await flushPromises()
  expect(row('board:zwei').get('.meta').text()).toBe('docs/alt')
})
