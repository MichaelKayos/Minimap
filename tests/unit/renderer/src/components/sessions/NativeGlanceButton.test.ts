/**
 * Der Knopf „Bild“ im Composer (agenten-zugriff/11): hängt den Blick des eigenen Fensters als Verweis an, nur wenn
 * Anbieter und Modell Bilder bestätigt annehmen; sonst steht der Grund als Wort da.
 */
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import NativeGlanceButton from '@src/renderer/src/components/sessions/NativeGlanceButton.vue'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { NativeDraft } from '@src/shared/contract/native'

function capabilities(images: boolean, attachments: 'confirmed' | 'unsupported' = 'confirmed'): NativeCapabilities {
  return {
    version: '1',
    models: [{ id: 'm', efforts: [], defaultEffort: null, images }],
    profiles: ['read-only'],
    features: { attachments }
  }
}

function mountButton(caps: NativeCapabilities | undefined, model: string | null = 'm', mail?: object) {
  const references: NativeDraft['references'] = []
  const draft = { references, options: { model: model ?? undefined }, mail }
  return { ...mountWithApp(NativeGlanceButton, { props: { capabilities: caps, draft } }), references }
}

describe('NativeGlanceButton', () => {
  it('mit bestätigter Bildfähigkeit: der Knopf hängt den Blick einmal an', async () => {
    const { wrapper, references } = mountButton(capabilities(true))
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Bild anhängen')
    await button.trigger('click')
    await button.trigger('click')
    expect(references).toEqual([{ kind: 'glance' }])
  })

  it('ohne Bildfähigkeit des Modells kein Knopf, der Grund als Wort', () => {
    const { wrapper } = mountButton(capabilities(false))
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.text()).toBe('Modell ohne Bilder')
  })

  it('ohne bestätigte Anhänge des Anbieters kein Knopf, der Grund als Wort', () => {
    const { wrapper } = mountButton(capabilities(true, 'unsupported'))
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.text()).toBe('Anbieter ohne Bilder')
  })

  it('ohne Fähigkeiten, ohne Modell oder in einer Mail zeigt er nichts', () => {
    expect(mountButton(undefined).wrapper.text()).toBe('')
    expect(mountButton(capabilities(true), null).wrapper.find('button').exists()).toBe(false)
    expect(mountButton(capabilities(true), 'm', {}).wrapper.html()).not.toContain('button')
  })
})
