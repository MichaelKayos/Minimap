// Ticket 23 (Q41, Q48; sicherheit.md): „Als Vorlage speichern“ zeigt vor dem Speichern, was bleibt und was die
// Bereinigung entfernt, und speichert genau die gezeigte Fassung mit Name und Herkunft. Eingebetteter Code lässt
// sich nicht bereinigen: kein Speichern. Ein Baustein lässt sich als Werkzeug speichern, eine Custom-Seite nicht.
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import InteractionPin from '@src/renderer/src/components/interactions/InteractionPin.vue'
import TemplateSaveDialog from '@src/renderer/src/components/interactions/TemplateSaveDialog.vue'
import { interactionLibrary } from '@src/shared/contract/interaction-library'
import { interactionPins } from '@src/shared/contract/interaction-pins'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const item: FrameItem = {
  interactionId: 'i1',
  version: 3,
  title: 'Release-Auswahl',
  sessionId: sid('s1'),
  state: 'pending',
  block: 'choice',
  question: { id: 'optionId', text: 'Wer zuerst?', options: [{ id: 'pilot', label: 'Pilotteam' }] }
}

type Preview = {
  version: number
  kept: ({ part: 'type'; type: string } | { part: 'field'; name: string } | { part: 'path'; path: string })[]
  removed: { part: 'answers' | 'session' | 'grants'; count?: number }[]
  blocked?: 'embedded_code' | 'component_definition'
}

function mountDialog(
  preview: Preview,
  saved: { id: string; version: number } | { reason: 'conflict'; path: string } = {
    id: 'team.release-auswahl',
    version: 1
  }
) {
  const api = createFakeApi()
  api.answer(interactionLibrary.preview, () => preview)
  api.answer(interactionLibrary.list, () => ({ templates: [], rejected: [] }))
  const save = vi.fn(() => saved)
  api.answer(interactionLibrary.save, save)
  return { ...mountWithApp(TemplateSaveDialog, { props: { item }, api, attach: true }), save }
}

describe('Als Vorlage speichern (Ticket 23)', () => {
  it('zeigt Bleibt und Entfernt und speichert die gezeigte Fassung als Teamvorlage', async () => {
    const { wrapper, save } = mountDialog({
      version: 3,
      kept: [
        { part: 'type', type: 'choice' },
        { part: 'field', name: 'question' }
      ],
      removed: [{ part: 'answers', count: 2 }, { part: 'session' }, { part: 'grants' }]
    })
    await flushPromises()
    expect(wrapper.get('[data-test="kept"]').text()).toContain('Typ choice')
    expect(wrapper.get('[data-test="kept"]').text()).toContain('Feld question')
    const removed = wrapper.findAll('[data-test="removed"] li').map((row) => row.text())
    expect(removed).toEqual(['Antworten (2)', 'Session und Umgebung', 'Freigaben'])
    await wrapper.get('[data-test="template-origin"]').setValue('team')
    await wrapper.get('[data-test="template-save"]').trigger('click')
    await flushPromises()
    expect(save).toHaveBeenCalledWith({ interactionId: 'i1', version: 3, origin: 'team', name: 'Release-Auswahl' })
    expect(wrapper.get('[data-test="template-saved"]').text()).toBe('Gespeichert')
  })

  it('bietet bei eingebettetem Code kein Speichern an', async () => {
    const { wrapper, save } = mountDialog({ version: 3, kept: [], removed: [], blocked: 'embedded_code' })
    await flushPromises()
    expect(wrapper.get('[data-test="blocked-embedded_code"]').text()).toContain('Eingebetteter Code')
    expect(wrapper.find('[data-test="template-save"]').exists()).toBe(false)
    expect(save).not.toHaveBeenCalled()
  })
})

describe('Gesperrte Vorlagen und Namenskonflikt (I5, I6)', () => {
  it('bietet bei einer Komponente kein Speichern an und nennt den Grund', async () => {
    const { wrapper } = mountDialog({ version: 1, kept: [], removed: [], blocked: 'component_definition' })
    await flushPromises()
    expect(wrapper.get('[data-test="blocked-component_definition"]').text()).toBe(
      'Komponente dieser Umgebung · Nicht bereinigbar'
    )
    expect(wrapper.find('[data-test="template-save"]').exists()).toBe(false)
  })

  it('nennt einen schon vergebenen Namen als eigenes Wort', async () => {
    const { wrapper } = mountDialog(
      { version: 3, kept: [{ part: 'type', type: 'choice' }], removed: [] },
      { reason: 'conflict', path: '/name' }
    )
    await flushPromises()
    await wrapper.get('[data-test="template-save"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="template-problem"]').text()).toBe('Name schon vergeben')
  })
})

describe('Als Werkzeug speichern (Ticket 23)', () => {
  function mountPin(target: FrameItem) {
    const api = createFakeApi()
    api.answer(interactionPins.list, () => [])
    const set = vi.fn(({ interactionId }: { interactionId: string }) => ({ interactionId, kind: 'tool' as const }))
    api.answer(interactionPins.set, set)
    return { ...mountWithApp(InteractionPin, { props: { item: target }, api }), set }
  }

  it('speichert einen Baustein als Werkzeug', async () => {
    const { wrapper, set } = mountPin(item)
    await wrapper.get('[data-test="save-tool"]').trigger('click')
    await flushPromises()
    expect(set).toHaveBeenCalledWith({ interactionId: 'i1', kind: 'tool' })
  })

  it('bietet einer Custom-Seite weder Werkzeug noch Vorlage an', () => {
    const { block: _block, ...page } = item
    const { wrapper } = mountPin(page)
    expect(wrapper.find('[data-test="pin"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="save-tool"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="save-template"]').exists()).toBe(false)
  })
})
