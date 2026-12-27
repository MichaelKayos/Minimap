/** Der Bereich Whiteboards der Canvas (whiteboards/02 und 08) in der Seitenleiste: seine Kopfzeile. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWhiteboardCreateDialogStore } from '@src/renderer/src/stores/whiteboard-create-dialog'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useWhiteboardScopeStore } from '@src/renderer/src/stores/whiteboard-scope'
import { heading, panel, region } from './SidePanel.testutil'

describe('Kopfzeile des Bereichs Whiteboards', () => {
  it('das Plus öffnet „Neues Whiteboard“ über der Übersicht im gewählten Bereich (whiteboard-canvas/02)', async () => {
    const wrapper = await panel('whiteboards')
    useWhiteboardScopeStore().choose('personal')
    const plus = heading(wrapper, 'whiteboards').get('[data-action="plus"]')
    expect(plus.attributes('aria-haspopup')).toBe('dialog')
    // Die Liste lädt nach und bedient das Plus, auch einen Klick davor (`use-plugin-lists.ts`).
    await plus.trigger('click')
    await vi.waitFor(() => expect(useWhiteboardCreateDialogStore().request).toBeDefined(), 4000)
    expect(useViewStore().page).toBe('whiteboards')
    expect(useWhiteboardCreateDialogStore().request).toEqual({ scope: 'personal' })
  })

  it('die Lupe öffnet und schließt die Suche der Liste und zeigt ihren Stand (whiteboards/08)', async () => {
    const wrapper = await panel('whiteboards')
    const search = heading(wrapper, 'whiteboards').get('[data-action="search"]')
    expect(search.attributes('aria-pressed')).toBe('false')
    await search.trigger('click')
    await flushPromises()
    expect(search.attributes('aria-pressed')).toBe('true')
    expect(region(wrapper, 'whiteboards').find('.side-search input').exists()).toBe(true)
    await search.trigger('click')
    expect(search.attributes('aria-pressed')).toBe('false')
    expect(region(wrapper, 'whiteboards').find('.side-search input').exists()).toBe(false)
  })

  it('aus einem offenen Board führt der Name zurück zu „Alle Whiteboards“ (whiteboards/08)', async () => {
    const wrapper = await panel('whiteboards')
    await useViewStore().navigate({ type: 'page', kind: 'whiteboards' })
    const library = useWhiteboardLibraryStore()
    library.open({ scope: 'project', path: 'plan.canvas', name: 'Plan' })
    await flushPromises()
    const link = heading(wrapper, 'whiteboards').get('h2 button.heading-link')
    expect(link.attributes('aria-current')).toBeUndefined()
    expect(link.find('svg').exists()).toBe(true)
    await link.trigger('click')
    await flushPromises()
    expect(library.opened).toBeUndefined()
    expect(useViewStore().page).toBe('whiteboards')
    expect(link.attributes('aria-current')).toBe('page')
  })
})
