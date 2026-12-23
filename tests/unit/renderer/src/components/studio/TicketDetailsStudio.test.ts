import { flushPromises } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { openDetails, button } from '../workflow/ticket-details.testutil'
describe('TicketDetails: „Im Studio öffnen“ (design-studio/08)', () => {
  it('steht nur, wenn der Bereich des Tickets einen Prototyp hat, und öffnet ihn im Studio (16)', async () => {
    const { wrapper, api } = await openDetails('02')
    api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
    api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
    expect(button(wrapper, 'Im Studio öffnen')).toBeUndefined()
    const studio = useStudioStore()
    studio.snapshot = {
      revision: 2,
      problems: [],
      unset: [],
      prototypes: [
        {
          kind: 'editable',
          file: '.minimap/studio/prototypes/pr-01m9k00000000000aa.json',
          version: 'v',
          id: 'pr-01m9k00000000000aa',
          name: 'Liste',
          createdAt: '2026-12-12T09:00:00.000Z',
          source: { kind: 'file', path: '.scratch/alpha/prototype/liste/clickdummy.html' },
          openNotes: 0
        }
      ]
    }
    await flushPromises()
    await button(wrapper, 'Im Studio öffnen')!.trigger('click')
    await flushPromises()
    expect(studio.selected).toBe('pr-01m9k00000000000aa')
    expect(useBrowserTabsStore().active).toMatchObject({ prototypeId: 'pr-01m9k00000000000aa' })
    expect(useViewStore().page).toBe('studio')
  })

  it('richtet einen Clickdummy des Bereichs ein, der noch kein Prototyp ist', async () => {
    const { wrapper, api } = await openDetails('02')
    api.studio.create.mockResolvedValue({ ok: true })
    api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
    api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
    const studio = useStudioStore()
    const path = '.scratch/alpha/prototype/karte/clickdummy.html'
    studio.snapshot = { revision: 2, problems: [], prototypes: [], unset: [{ path, area: 'alpha', topic: 'karte' }] }
    await flushPromises()
    await button(wrapper, 'Im Studio öffnen')!.trigger('click')
    await flushPromises()
    expect(api.studio.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'karte', source: { kind: 'file', path } })
    )
    expect(studio.selected).toBe(api.studio.create.mock.calls[0]![0].id)
  })
})
