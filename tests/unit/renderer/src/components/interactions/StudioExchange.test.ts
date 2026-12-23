// Austausch mit dem Studio im Fenster (agent-driven-interactions/20): „Im Studio öffnen“ wählt eine Version und öffnet
// den neuen Prototyp, ein Grund steht als Wort da. Eine Seite, deren Antwort der Rahmen wählt, zeigt die Optionen
// aus dem Katalog im Fuß. „Zur Entscheidung stellen“ nennt den Empfänger mit Statuswort.
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InteractionFrameOptions from '@src/renderer/src/components/interactions/InteractionFrameOptions.vue'
import InteractionToStudio from '@src/renderer/src/components/interactions/InteractionToStudio.vue'
import StudioOfferDialog from '@src/renderer/src/components/interactions/StudioOfferDialog.vue'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useStudioExchangeStore } from '@src/renderer/src/stores/studio-exchange'
import { interactions } from '@src/shared/contract/interactions'
import { studioExchange } from '@src/shared/contract/studio-exchange'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const PROTOTYPE = 'pr-01m9fh5nt0garhjtdh'
const page: FrameItem = {
  interactionId: 'i1',
  version: 2,
  sessionId: sid('s1'),
  state: 'pending',
  question: {
    id: 'stand',
    text: 'Diesen Stand übernehmen?',
    options: [
      { id: 'adopt', label: 'Übernehmen' },
      { id: 'discard', label: 'Verwerfen' }
    ]
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('Im Studio öffnen', () => {
  function mountToStudio(answer: () => object) {
    const api = createFakeApi()
    api.answer(interactions.versions, () => [
      { version: 2, savedAt: T0, current: true },
      { version: 1, savedAt: T0 - 60_000, current: false }
    ])
    const toStudio = vi.fn(answer)
    api.answer(studioExchange.toStudio, toStudio as never)
    const mounted = mountWithApp(InteractionToStudio, { props: { item: page }, api, attach: true })
    const reveal = vi.spyOn(usePluginSlotsStore().studioFrame!, 'reveal').mockImplementation(() => undefined)
    return { ...mounted, toStudio, reveal }
  }

  it('bietet bei entferntem Studio keine Übernahme an und sendet nichts', async () => {
    const { wrapper, toStudio } = mountToStudio(() => ({ reason: 'missing' }))
    const slots = usePluginSlotsStore()
    slots.parts = slots.parts.filter((part) => part.id !== 'design-studio')
    await flushPromises()
    expect(wrapper.find('[data-test=to-studio]').exists()).toBe(false)
    expect(await useStudioExchangeStore().toStudio('i1', 1)).toBe('unsupported')
    expect(toStudio).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('öffnet die gewählte Version als Prototyp', async () => {
    const source = { kind: 'file', path: `.minimap/studio/imports/${PROTOTYPE}/index.html` }
    const { wrapper, toStudio, reveal } = mountToStudio(() => ({ prototypeId: PROTOTYPE, source }))
    await wrapper.get('[data-test="to-studio"]').trigger('click')
    await flushPromises()
    const radios = document.querySelectorAll<HTMLInputElement>('input[name="to-studio"]')
    expect([...radios].map((radio) => radio.parentElement?.textContent?.trim())).toEqual([
      'Version 2 (gezeigt)',
      'Version 1'
    ])
    expect(radios[0]?.checked).toBe(true)
    radios[1]?.click()
    document.querySelector<HTMLFormElement>('.to-studio form')?.requestSubmit()
    await flushPromises()
    expect(toStudio).toHaveBeenCalledWith({ interactionId: 'i1', version: 1 })
    expect(reveal).toHaveBeenCalledWith(PROTOTYPE, source)
    expect(document.querySelector('.to-studio')).toBeNull()
    wrapper.unmount()
  })

  it('nennt einen fehlenden Stand als Wort und bleibt offen', async () => {
    const { wrapper, reveal } = mountToStudio(() => ({ reason: 'missing' }))
    await wrapper.get('[data-test="to-studio"]').trigger('click')
    await flushPromises()
    document.querySelector<HTMLFormElement>('.to-studio form')?.requestSubmit()
    await flushPromises()
    expect(document.querySelector('[data-test="to-studio-problem"]')?.textContent?.trim()).toBe('Stand fehlt')
    expect(reveal).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('Antwort im Rahmen', () => {
  it('zeigt Frage und Optionen und wählt im Rahmen', async () => {
    const api = createFakeApi()
    const select = vi.fn(() => ({ ...page, frameAnswer: true as const, draft: 'adopt' }))
    api.answer(interactions.select, select)
    const { wrapper } = mountWithApp(InteractionFrameOptions, { props: { item: { ...page, frameAnswer: true } }, api })
    expect(wrapper.get('[data-test="frame-options"]').text()).toContain('Diesen Stand übernehmen?')
    await wrapper.get('[data-test="frame-option-adopt"]').trigger('click')
    await flushPromises()
    expect(select).toHaveBeenCalledWith({ interactionId: 'i1', version: 2, optionId: 'adopt' })
  })

  it('bleibt bei einer gewöhnlichen Seite leer', () => {
    const { wrapper } = mountWithApp(InteractionFrameOptions, { props: { item: page }, api: createFakeApi() })
    expect(wrapper.find('[data-test="frame-options"]').exists()).toBe(false)
  })
})

describe('Zur Entscheidung stellen', () => {
  function mountOffer(session?: string) {
    const api = createFakeApi()
    const offer = vi.fn(() => ({ interactionId: 'i9' }))
    api.answer(studioExchange.offer, offer as never)
    const mounted = mountWithApp(StudioOfferDialog, { api, attach: true })
    vi.spyOn(usePluginSlotsStore().studioFrame!, 'prototype').mockImplementation((id) =>
      id === PROTOTYPE ? { id, name: 'Entwurf', ...(session && { session: sid(session) }) } : undefined
    )
    useStudioExchangeStore().showOffer(PROTOTYPE)
    return { ...mounted, offer }
  }

  it('ohne Session gibt es nichts zu senden', async () => {
    const { wrapper } = mountOffer()
    await flushPromises()
    expect(document.querySelector('[data-test="offer-recipient"]')?.textContent?.trim()).toBe(
      'Keine Session zugeordnet'
    )
    expect(document.querySelector<HTMLButtonElement>('.studio-offer button[type="submit"]')?.disabled).toBe(true)
    wrapper.unmount()
  })

  it('stellt den Stand mit dem Schlüssel des Dialogs zur Entscheidung', async () => {
    const { wrapper, offer } = mountOffer('s1')
    await flushPromises()
    const exchange = useStudioExchangeStore()
    await exchange.offer()
    await flushPromises()
    expect(offer).toHaveBeenCalledWith({ prototypeId: PROTOTYPE, requestKey: exchange.offering?.requestKey })
    expect(document.querySelector('[data-test="offer-done"]')?.textContent?.trim()).toBe('Zur Entscheidung gestellt')
    wrapper.unmount()
  })
})
