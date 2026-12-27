// Ticket 18: Die Kommunikationsleiste schreibt über den Sessionkanal des offenen Chats, nennt sonst den Grund als
// Wort; eine Markierung geht mit Ort und Kommentar an die gezeigte Fassung; Live bleibt aus bis „Freigeben“.
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import InteractionFeedback from '@src/renderer/src/components/interactions/InteractionFeedback.vue'
import { useChatChannelsStore } from '@src/renderer/src/stores/chat-channels'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import type { ChatState } from '@src/renderer/src/sessions/composer-intent'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const item: FrameItem = {
  interactionId: 'i1',
  version: 2,
  title: 'Navigation',
  sessionId: sid('s1'),
  state: 'pending',
  block: 'choice',
  question: {
    id: 'optionId',
    text: 'Welche Navigation?',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  },
  draft: 'top'
}

function mountFeedback(kind: 'native' | 'terminal', state?: ChatState, shown: FrameItem = item) {
  const api = createFakeApi()
  const annotate = vi.fn(() => ({ ...shown }))
  const live = vi.fn(({ fields }: { fields: string[] }) => ({ ...shown, live: fields }))
  api.answer(interactions.annotate, annotate)
  api.answer(interactions.live, live)
  const mounted = mountWithApp(InteractionFeedback, { props: { item: shown }, api })
  useSessionsStore().sessions = [session({ id: 's1', kind })]
  const sendText = vi.fn(async () => true)
  if (state) useChatChannelsStore().register('s1', { state: ref(state), begin: vi.fn(), sendText })
  return { ...mounted, sendText, annotate, live }
}

describe('Kommunikationsleiste', () => {
  it('sendet über denselben Sessionkanal, mit Bezug und ohne lokale Auswahl', async () => {
    const { wrapper, sendText } = mountFeedback('native', 'free')
    await flushPromises()
    await wrapper.get('[data-test="bar-text"]').setValue('Gilt das mobil?')
    await wrapper.get('[data-test="bar"]').trigger('submit')
    await flushPromises()
    expect(sendText).toHaveBeenCalledOnce()
    const text = (sendText.mock.calls[0] as unknown as [string])[0]
    expect(text).toContain('Interaktion i1, Fassung 2')
    expect(text).toContain('Gilt das mobil?')
    expect(text).not.toContain('Kopfleiste')
    expect(wrapper.get('[data-test="bar-result"]').text()).toBe('Gesendet')
  })

  it('beauftragt die Überarbeitung genau der gezeigten Fassung', async () => {
    const { wrapper, sendText } = mountFeedback('native', 'free')
    await flushPromises()
    await wrapper.get('[data-test="bar-revise"]').trigger('click')
    await flushPromises()
    expect((sendText.mock.calls[0] as unknown as [string])[0]).toContain('baseVersion 2')
  })

  it('schreibt nie in ein Terminal und nennt ohne offenen Chat den Grund', async () => {
    const terminal = mountFeedback('terminal')
    await flushPromises()
    expect(terminal.wrapper.get('[data-test="bar-reason"]').text()).toBe('Terminal-Session')
    expect(terminal.wrapper.get('[data-test="bar-revise"]').attributes('disabled')).toBeDefined()
    terminal.wrapper.unmount()
    const closed = mountFeedback('native')
    await flushPromises()
    expect(closed.wrapper.get('[data-test="bar-reason"]').text()).toBe('Chat nicht geöffnet')
  })

  it('legt während eines Auftrags nichts in die Session', async () => {
    const { wrapper, sendText } = mountFeedback('native', 'running')
    await flushPromises()
    expect(wrapper.get('[data-test="bar-reason"]').text()).toBe('Auftrag läuft')
    await wrapper.get('[data-test="bar-revise"]').trigger('click')
    expect(sendText).not.toHaveBeenCalled()
  })
})

describe('Markieren und Live', () => {
  it('sendet eine Markierung mit Abschnitt und Kommentar an die gezeigte Fassung', async () => {
    const { wrapper, annotate } = mountFeedback('native', 'free')
    await wrapper.get('[data-test="mark"]').trigger('click')
    await wrapper.get('[data-test="mark-place"]').setValue('side')
    await wrapper.get('[data-test="mark-comment"]').setValue('Zu breit')
    await wrapper.get('[data-test="mark-form"]').trigger('submit')
    await flushPromises()
    expect(annotate).toHaveBeenCalledWith(
      expect.objectContaining({
        interactionId: 'i1',
        version: 2,
        anchor: { kind: 'section', sectionId: 'side' },
        comment: 'Zu breit'
      })
    )
  })

  it('gibt erst mit „Freigeben“ frei und beendet mit „Beenden“', async () => {
    const { wrapper, live } = mountFeedback('native', 'free')
    expect(wrapper.find('[data-test="live-status"]').exists()).toBe(false)
    await wrapper.get('[data-test="live-toggle"]').trigger('click')
    await wrapper.get('[data-test="live-panel"] input[type="checkbox"]').setValue(true)
    expect(live).not.toHaveBeenCalled()
    await wrapper.get('[data-test="live-release"]').trigger('click')
    await flushPromises()
    expect(live).toHaveBeenCalledWith({ interactionId: 'i1', version: 2, fields: ['optionId'] })
    await wrapper.setProps({ item: { ...item, live: ['optionId'] } })
    expect(wrapper.get('[data-test="live-status"]').text()).toContain('Live')
    await wrapper.get('[data-test="live-stop"]').trigger('click')
    await flushPromises()
    expect(live).toHaveBeenLastCalledWith({ interactionId: 'i1', version: 2, fields: [] })
  })

  it('setzt die Fundstelle einer Markierung als Bezug in die Leiste', async () => {
    const marked = {
      ...item,
      annotations: [{ eventId: 'e1', version: 2, anchor: { kind: 'page' as const }, comment: 'Zu dunkel' }]
    }
    const { wrapper, sendText } = mountFeedback('native', 'free', marked)
    await flushPromises()
    await wrapper.get('[data-test="markers"] button').trigger('click')
    await wrapper.get('[data-test="bar-text"]').setValue('Warum?')
    await wrapper.get('[data-test="bar"]').trigger('submit')
    await flushPromises()
    const text = (sendText.mock.calls[0] as unknown as [string])[0]
    expect(text).toContain('Fundstelle: Version 2 · Ganze Seite')
    expect(text).not.toContain('Zu dunkel')
  })
})

describe('Verwaiste Markierungen', () => {
  it('stehen in einer eigenen Gruppe mit Zahl und Statuswort', async () => {
    const marked = {
      ...item,
      annotations: [
        {
          eventId: 'e1',
          version: 1,
          anchor: { kind: 'section' as const, sectionId: 'alt' },
          comment: 'Weg',
          orphaned: true as const
        },
        { eventId: 'e2', version: 2, anchor: { kind: 'page' as const }, comment: 'Da' }
      ]
    }
    const { wrapper } = mountFeedback('native', 'free', marked)
    await flushPromises()
    expect(wrapper.get('[data-test="orphaned"]').text()).toBe('Ohne Ziel · 1')
    expect(wrapper.get('[data-event="e1"]').text()).toContain('Version 1 · Ohne Ziel')
    expect(wrapper.get('[data-test="markers"]').text()).toContain('Da')
  })
})
