import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useWhiteboardTemplatesStore } from '@src/renderer/src/stores/whiteboard-templates'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWhiteboardEditorStore } from '@src/renderer/src/stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '@src/renderer/src/stores/whiteboard-overview'
import { useWhiteboardScopeStore } from '@src/renderer/src/stores/whiteboard-scope'
import WhiteboardsOverview from '@src/renderer/src/components/whiteboards/WhiteboardsOverview.vue'
import WhiteboardsPanel from '@src/renderer/src/components/whiteboards/WhiteboardsPanel.vue'

/** Seitenleiste und Übersicht der Whiteboards (whiteboards/02). */

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function mount<C extends typeof WhiteboardsPanel | typeof WhiteboardsOverview>(component: C, attach = false) {
  const { wrapper } = mountWithApp(component, { attach })
  mounted = wrapper
  return wrapper
}

const pressed = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('[role="group"] button').map((button) => [button.text(), button.attributes('aria-pressed')] as const)

describe('Seitenleiste Whiteboards', () => {
  it('startet im Projekt; beide Speicherbereiche als Segmente', () => {
    const wrapper = mount(WhiteboardsPanel)
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Speicherbereich')
    expect(pressed(wrapper)).toEqual([
      ['Projekt', 'true'],
      ['Persönlich', 'false']
    ])
  })

  it('schaltet den Speicherbereich um', async () => {
    const wrapper = mount(WhiteboardsPanel)
    await wrapper.get('[data-scope="personal"]').trigger('click')
    await flushPromises()
    expect(useWhiteboardScopeStore().scope).toBe('personal')
    expect(pressed(wrapper)).toEqual([
      ['Projekt', 'false'],
      ['Persönlich', 'true']
    ])
  })

  it('„Alle Whiteboards“ öffnet die Übersicht und ist dann aktuell; unter Gruppen steht „Ohne Gruppe“', async () => {
    const wrapper = mount(WhiteboardsPanel)
    const all = wrapper.get('li[data-key="all"]')
    expect(all.text()).toBe('Alle Whiteboards')
    // Darüber die angehefteten Boards der Ansicht (whiteboards/05).
    expect(wrapper.findAll('.side-section').map((head) => head.text())).toEqual(['Angeheftet', 'Gruppen'])
    // Rechts die Zahl der Boards ohne Gruppe (whiteboards/04).
    expect(wrapper.get('li[data-key="ungrouped"] .title').text()).toBe('Ohne Gruppe')
    await all.trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('whiteboards')
    expect(wrapper.get('li[data-key="all"]').attributes('aria-current')).toBe('true')
    expect(wrapper.get('li[data-key="ungrouped"]').attributes('aria-current')).toBeUndefined()
  })

  it('„Ohne Gruppe“ wählt die Ansicht der Übersicht; „Alle Whiteboards“ wieder alle', async () => {
    const wrapper = mount(WhiteboardsPanel)
    await wrapper.get('li[data-key="ungrouped"]').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('whiteboards')
    expect(useWhiteboardOverviewStore().view).toBe('ungrouped')
    expect(wrapper.get('li[data-key="ungrouped"]').attributes('aria-current')).toBe('true')
    await wrapper.get('li[data-key="all"]').trigger('click')
    await flushPromises()
    expect(useWhiteboardOverviewStore().view).toBe('all')
  })

  it('solange ein Board offen ist, ist keine Ansicht aktuell', async () => {
    const wrapper = mount(WhiteboardsPanel)
    await wrapper.get('li[data-key="all"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('li[data-key="all"]').attributes('aria-current')).toBe('true')
    useWhiteboardLibraryStore().open({ scope: 'project', path: 'a.canvas', name: 'A' })
    await vi.waitFor(() => expect(wrapper.get('li[data-key="all"]').attributes('aria-current')).toBeUndefined())
  })

  it('aus einem offenen Board führt „Alle Whiteboards“ erst nach der Rückfrage zur Übersicht', async () => {
    const wrapper = mount(WhiteboardsPanel)
    await wrapper.get('li[data-key="all"]').trigger('click')
    await flushPromises()
    const library = useWhiteboardLibraryStore()
    library.open({ scope: 'project', path: 'plan.canvas', name: 'Plan' })
    const answer = vi.fn(() => Promise.resolve(false))
    const unregister = useWhiteboardEditorStore().register(answer)
    await flushPromises()
    // Im offenen Board ist die Übersicht nicht die aktuelle Seite.
    expect(wrapper.get('li[data-key="all"]').attributes('aria-current')).toBeUndefined()

    await wrapper.get('li[data-key="all"]').trigger('click')
    await flushPromises()
    expect(answer).toHaveBeenCalledTimes(1)
    expect(library.opened?.path).toBe('plan.canvas')

    answer.mockResolvedValue(true)
    await wrapper.get('li[data-key="all"]').trigger('click')
    await flushPromises()
    expect(library.opened).toBeUndefined()
    expect(useViewStore().page).toBe('whiteboards')
    unregister()
  })

  it('der Fokus geht auf „Alle Whiteboards“', async () => {
    const wrapper = mount(WhiteboardsPanel, true)
    ;(wrapper.vm as unknown as { focusList(): void }).focusList()
    expect(document.activeElement).toBe(wrapper.get('li[data-key="all"]').element)
  })
})

describe('Übersicht Whiteboards', () => {
  it('zeigt Überschrift und Leerzustand, ohne Index', () => {
    const wrapper = mount(WhiteboardsOverview)
    expect(wrapper.get('h1').text()).toBe('Whiteboards')
    expect(wrapper.get('.empty').text()).toBe('Noch keine Whiteboards')
    expect(wrapper.find('[role="group"]').exists()).toBe(false)
  })

  it('im schmalen Fenster trägt der Kopf den Speicherbereich, umschaltbar', async () => {
    const wrapper = mount(WhiteboardsOverview)
    useDrawerStore().narrow = true
    await flushPromises()
    expect(pressed(wrapper)[0]).toEqual(['Projekt', 'true'])
    await wrapper.get('[data-scope="personal"]').trigger('click')
    expect(useWhiteboardScopeStore().scope).toBe('personal')
  })

  it.each([false, true])('ebenso im breiten Fenster mit eingeklappter Seitenleiste (Vorlagen: %s)', async (shown) => {
    const wrapper = mount(WhiteboardsOverview)
    if (shown) useWhiteboardTemplatesStore().show()
    await flushPromises()
    expect(wrapper.find('.scope-switch').exists()).toBe(false)

    useSidebarStore().setCollapsed(true)
    await flushPromises()
    const head = wrapper.get(shown ? '.whiteboard-templates header' : '.whiteboards header')
    expect(head.findAll('.scope-switch button').map((one) => one.text())).toEqual(['Projekt', 'Persönlich'])
    await head.get('[data-scope="personal"]').trigger('click')
    expect(useWhiteboardScopeStore().scope).toBe('personal')

    useSidebarStore().setCollapsed(false)
    await flushPromises()
    expect(wrapper.find('.scope-switch').exists()).toBe(false)
  })
})
