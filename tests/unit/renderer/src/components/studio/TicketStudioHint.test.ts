/**
 * „Im Studio öffnen“ ist ein Hinweis des Design-Studios an einem Ticket (`ticketHints`, erweiterungen/36): nur in den
 * Details und nur, wenn der Bereich des Tickets einen Prototyp oder Clickdummy hat; der Klick öffnet ihn im Studio.
 */
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { ticketRef, type TicketRef } from '@src/shared/workflow/ticket-ref'
import TicketStudioHint from '@src/renderer/src/components/studio/TicketStudioHint.vue'

const PATH = '.scratch/alpha/issues/23-t.md'

function mount(place: TicketRef['place'], withPrototype: boolean) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const studio = useStudioStore()
  vi.spyOn(studio, 'studioOfArea').mockReturnValue(withPrototype ? ({ id: 'p1' } as never) : undefined)
  const openArea = vi.spyOn(studio, 'openArea').mockResolvedValue()
  const { wrapper } = mountWithApp(TicketStudioHint, { props: { ticket: ticketRef(PATH, '/repo', place) }, pinia })
  return { wrapper, openArea, studio }
}

describe('TicketStudioHint (erweiterungen/36)', () => {
  it('in den Details mit Prototyp: der Knopf öffnet den Bereich im Studio', async () => {
    const { wrapper, openArea, studio } = mount('details', true)
    expect(studio.studioOfArea).toHaveBeenCalledWith('alpha')
    const button = wrapper.get('button.studio-action')
    expect(button.text()).toBe('Im Studio öffnen')
    await button.trigger('click')
    expect(openArea).toHaveBeenCalledWith('alpha')
  })

  it('ohne Prototyp oder auf Board und Kopie: nichts', () => {
    expect(mount('details', false).wrapper.find('button').exists()).toBe(false)
    expect(mount('board', true).wrapper.find('button').exists()).toBe(false)
    expect(mount('copy', true).wrapper.find('button').exists()).toBe(false)
  })
})
