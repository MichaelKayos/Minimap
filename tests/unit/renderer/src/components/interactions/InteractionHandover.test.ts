// Ticket 21: „Übergeben …“ im Kopf einer offenen Frage. Die Vorschau nennt Ziel, Fassung, Rechte, endende Freigaben
// und offene Zustellungen; Abbrechen sendet nichts. Die Bestätigung trägt Agent, Revision der Vorschau und die
// ausdrückliche Mitnahme; das Ergebnis steht als Wort da.
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InteractionHandover from '@src/renderer/src/components/interactions/InteractionHandover.vue'
import { interactionHandover } from '@src/shared/contract/interaction-handover'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const item: FrameItem = {
  interactionId: 'i1',
  version: 2,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'choice',
  question: { id: 'optionId', options: [{ id: 'pilot', label: 'Pilotteam' }] }
}
const reviewer = { agent: 'agent:pruefer', name: 'Prüfer', principal: 'claude', sessionId: sid('s2') }
const preview = (outstanding: { sequence: number; eventId: string; kind: 'answer' }[] = []) => ({
  interactionId: 'i1',
  version: 2,
  revision: 5,
  recipient: reviewer,
  rights: ['read' as const, 'receive' as const, 'revise' as const, 'close' as const],
  released: ['live' as const],
  outstanding,
  carry: outstanding.length > 0
})

afterEach(() => vi.restoreAllMocks())

function mountHandover(options: { outstanding?: boolean; recipients?: (typeof reviewer)[] } = {}) {
  const api = createFakeApi()
  api.answer(interactionHandover.recipients, () => options.recipients ?? [reviewer])
  api.answer(interactionHandover.preview, () =>
    preview(options.outstanding ? [{ sequence: 1, eventId: 'klick-1', kind: 'answer' }] : [])
  )
  const confirm = vi.fn(() => ({ recipient: reviewer, notice: 'sent' as const }))
  api.answer(interactionHandover.confirm, confirm)
  const mounted = mountWithApp(InteractionHandover, { props: { item }, api, attach: true })
  const click = async (test: string) => {
    await mounted.wrapper.get(`[data-test="${test}"]`).trigger('click')
    await flushPromises()
  }
  return { ...mounted, click, confirm }
}

describe('Übergabe im Kopf', () => {
  it('zeigt Ziel, Fassung, Rechte, endende Freigaben und übergibt nach Bestätigung', async () => {
    const { wrapper, click, confirm } = mountHandover()
    await click('handover-open')
    await wrapper.get('[data-test="handover-recipient"]').setValue('agent:pruefer')
    await flushPromises()
    const shown = wrapper.get('[data-test="handover-preview"]').text()
    expect(shown).toContain('Prüfer (agent:pruefer)')
    expect(shown).toContain('Version 2')
    expect(shown).toContain('Antworten empfangen')
    expect(shown).toContain('Live-Übertragung')
    expect(shown).toContain('Keine')
    await click('handover-confirm')
    expect(confirm).toHaveBeenCalledWith({
      interactionId: 'i1',
      version: 2,
      agent: 'agent:pruefer',
      carry: false,
      expected: 5,
      confirmed: true
    })
    expect(wrapper.get('[data-test="handover-done"]').text()).toBe('Übergeben an Prüfer')
    wrapper.unmount()
  })

  it('verlangt bei offenen Zustellungen die ausdrückliche Mitnahme', async () => {
    const { wrapper, click, confirm } = mountHandover({ outstanding: true })
    await click('handover-open')
    await wrapper.get('[data-test="handover-recipient"]').setValue('agent:pruefer')
    await flushPromises()
    expect(wrapper.get('[data-test="handover-preview"]').text()).toContain('Ereignis 1')
    expect(wrapper.get('[data-test="handover-confirm"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-test="handover-carry"]').setValue(true)
    await click('handover-confirm')
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ carry: true }))
    wrapper.unmount()
  })

  it('Abbrechen sendet nichts', async () => {
    const { wrapper, click, confirm } = mountHandover()
    await click('handover-open')
    await wrapper.get('[data-test="handover-recipient"]').setValue('agent:pruefer')
    await flushPromises()
    await click('handover-cancel')
    expect(wrapper.find('[data-test="handover-preview"]').exists()).toBe(false)
    expect(confirm).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('nennt fehlende Empfänger als Wort', async () => {
    const { wrapper, click } = mountHandover({ recipients: [] })
    await click('handover-open')
    expect(wrapper.get('[data-test="handover-none"]').text()).toBe('Kein Agent erreichbar')
    wrapper.unmount()
  })
})
