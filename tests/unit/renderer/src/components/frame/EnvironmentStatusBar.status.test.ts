/**
 * Statuswörter der Nutzer-Erweiterungen in der Fußzeile (erweiterungen/28, Entscheidungen 6 und 7): höchstens eins je
 * Erweiterung, ohne eigene Farbe, mit `lang` der Sprache, in der es steht; vor dem ersten Gebrauch keins, und keins
 * lädt ein Bündel. Abschalten nimmt es weg. Der Knopf führt zur Liste der Erweiterungen.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import mitMenue from '@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json'
import { contract } from '@src/shared/contract'
import EnvironmentStatusBar from '@src/renderer/src/components/frame/EnvironmentStatusBar.vue'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

async function bar(status?: string, language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  api.answer(contract.userExtensions.mode, () => ({ safeMode: false, announce: false }))
  api.answer(contract.userExtensions.list, () => [
    { id: 'menue-zaehler', place: 'user', state: { kind: 'ready' }, manifest: mitMenue, status }
  ])
  const mounted = mountWithApp(EnvironmentStatusBar, { api, language, props: { path: '/repo' } })
  await useUserExtensionsStore().load()
  await flushPromises()
  return { ...mounted, words: () => mounted.wrapper.findAll('[data-status-word]') }
}

describe('Statuswort in der Fußzeile (erweiterungen/28)', () => {
  it('vor dem ersten Gebrauch keins, und kein Bündel lädt', async () => {
    const { words, wrapper } = await bar()
    expect(words()).toEqual([])
    expect(loadBundle).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('ein Wort, ohne eigene Farbe, mit lang; ohne deutschen Text englisch mit lang="en"', async () => {
    const german = await bar('counted')
    const [word] = german.words()
    expect(german.words()).toHaveLength(1)
    expect(word?.text()).toBe('gezählt')
    expect(word?.attributes('lang')).toBe('de')
    expect(word?.classes()).toEqual(['status-word'])
    expect(word?.attributes('title')).toBe('Erweiterung Menü-Zähler')
    german.wrapper.unmount()
    const fallback = await bar('cleared')
    expect(fallback.words()[0]?.text()).toBe('cleared')
    expect(fallback.words()[0]?.attributes('lang')).toBe('en')
    fallback.wrapper.unmount()
  })

  it('abschalten nimmt den Eintrag weg', async () => {
    const { words, wrapper } = await bar('counted')
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { 'menue-zaehler': 'off' } }
    await flushPromises()
    expect(words()).toEqual([])
    wrapper.unmount()
  })

  it('der Knopf öffnet die Einstellungen', async () => {
    const { words, wrapper } = await bar('counted')
    await words()[0]?.trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBe('settings')
    wrapper.unmount()
  })
})
