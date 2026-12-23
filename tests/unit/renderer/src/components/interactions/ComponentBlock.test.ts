// Ticket 60: Eine eigene Komponente rendert ohne Zusatzcode aus ihrer Definition: Kopf mit Titel und Version, die
// Felder mit den Beschriftungen des Agenten, die Zahl als Feld mit Wort bei falscher Eingabe. Jede Eingabe ist nur
// lokale Auswahl. Im Katalog „Komponenten“ wechselt die Versionswahl Felder und Aufruf, ohne etwas zu senden.
import { flushPromises } from '@vue/test-utils'
import fixture from '@fixtures/agent-driven-interactions/quick/component.json'
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BlockCatalog from '@src/renderer/src/components/interactions/BlockCatalog.vue'
import ComponentBlock from '@src/renderer/src/components/interactions/ComponentBlock.vue'
import { useInteractionLibraryStore } from '@src/renderer/src/stores/interaction-library'
import { interactionLibrary } from '@src/shared/contract/interaction-library'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { componentType } from '@src/shared/interactions/quick/component'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const content = v.parse(componentType.content, fixture.example.content)
const frame = componentType.frame!(content)!
const item: FrameItem = {
  interactionId: 'i60',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'component',
  question: frame.question,
  compose: frame.compose!,
  component: frame.component!
}

afterEach(() => vi.restoreAllMocks())

describe('Baustein component', () => {
  it('zeigt Titel und Version der Definition und ihre Felder ohne Vorauswahl', () => {
    const api = createFakeApi()
    const { wrapper } = mountWithApp(ComponentBlock, { props: { item }, api })
    expect(wrapper.get('.component-head').text()).toBe('Release-Check · Version 1')
    expect(wrapper.text()).toContain('Wie sollen wir fortfahren?')
    expect(wrapper.text()).toContain('Betroffene Bereiche')
    expect(wrapper.findAll('input:checked')).toHaveLength(0)
    expect(wrapper.find('[data-test="number-invalid"]').exists()).toBe(false)
  })

  it('setzt die Zahl als getippten Text und nennt einen Text, der keine Zahl ist, als Wort', async () => {
    const api = createFakeApi()
    api.answer(interactions.select, () => item)
    const { wrapper } = mountWithApp(ComponentBlock, { props: { item }, api })
    const field = wrapper.get('[data-test="leaf-number"] input')
    await field.setValue('viel')
    await flushPromises()
    expect(wrapper.get('[data-test="number-invalid"]').text()).toBe('Keine Zahl')
    await field.setValue('0')
    await flushPromises()
    expect(wrapper.find('[data-test="number-invalid"]').exists()).toBe(false)
    expect(api.interactions.select.mock.lastCall?.[0]).toEqual({
      interactionId: 'i60',
      version: 1,
      leafId: 'cost',
      value: '0'
    })
    expect(api.interactions.send).not.toHaveBeenCalled()
  })
})

describe('Eigene Komponenten im Katalog', () => {
  it('nennt Herkunft und Version und wechselt mit der Versionswahl Felder und Aufruf', async () => {
    const api = createFakeApi()
    const second = {
      ...content.definition,
      version: 2,
      title: 'Release-Check kurz',
      fields: [content.definition.fields[0]!]
    }
    api.answer(interactionLibrary.components, () => ({
      components: [
        { id: 'release.check', title: 'Release-Check kurz', origin: 'own', definitions: [content.definition, second] }
      ]
    }))
    const { wrapper } = mountWithApp(BlockCatalog, { api })
    await useInteractionLibraryStore().loadComponents()
    await flushPromises()
    const shelf = wrapper.get('[data-test="own-components"]')
    expect(shelf.text()).toContain('Eigene Komponenten')
    expect(shelf.get('summary').text()).toContain('Eigene · Version 2')
    expect(shelf.findAll('[data-test="component-fields"] li')).toHaveLength(1)
    await shelf.get('[data-test="component-version"]').setValue('1')
    await flushPromises()
    expect(shelf.findAll('[data-test="component-fields"] li')).toHaveLength(5)
    expect(shelf.get('[data-test="component-call"]').text()).toContain('"version": 1')
    expect(shelf.get('[data-test="component-answer"]').text()).toContain('"cost": 0')
  })
})
