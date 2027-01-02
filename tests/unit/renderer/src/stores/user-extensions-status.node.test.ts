/**
 * Befehle, Kürzel und Statuswort der Nutzer-Erweiterungen im Fenster (erweiterungen/28): Menü-Befehle stehen auch in
 * der Suche, die Kürzel der laufenden entscheidet der Store (Kern zuerst, dann die frühere), und das Statuswort kommt
 * vom Bündel oder vom Haupt-Teil der eigenen Instanz. Vor dem ersten Gebrauch steht keins, und keins lädt ein Bündel.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import mitMenue from '@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json'
import { contract } from '@src/shared/contract'
import type { ExtensionContext } from '@src/shared/extension-api/api'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { fakeApi } from '../../../api-module'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

/** Eine Kopie mit anderer `id`, sonst gleich: Ihre Kürzel kollidieren mit denen des Originals. */
const copy = (id: string) => ({ ...mitMenue, id })

function listed(entries: readonly object[]) {
  fakeApi().answer(contract.userExtensions.list, () => entries as never)
}

beforeEach(() => {
  setActivePinia(createPinia())
  loadBundle.mockReset()
  listed([{ id: 'menue-zaehler', place: 'user', state: { kind: 'ready' }, manifest: mitMenue }])
})

describe('Befehle und Kürzel (erweiterungen/28)', () => {
  it('Menü-Befehle stehen wie die übrigen in der Suche, Titel deutsch mit Rückfall Englisch', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    expect(store.actions('de').map(({ id, title }) => [id, title])).toEqual([
      ['menue-zaehler.zaehlen', 'Zählen'],
      ['menue-zaehler.leeren', 'Zählung leeren'],
      ['menue-zaehler.zeigen', 'Show count']
    ])
  })

  it('geltende Kürzel für Fenster und Übersicht; die spätere mit derselben Taste steht in der Liste als vergeben', async () => {
    listed([
      { id: 'menue-zaehler', place: 'user', state: { kind: 'ready' }, manifest: mitMenue },
      { id: 'zweiter', place: 'user', state: { kind: 'ready' }, manifest: copy('zweiter') }
    ])
    const store = useUserExtensionsStore()
    await store.load()
    const parts = store.keyParts('de')
    expect(parts.triggers.map(({ plugin, own }) => `${plugin}.${own}`)).toEqual([
      'menue-zaehler.zaehlen',
      'menue-zaehler.zeigen'
    ])
    expect(parts.added.map(({ id, area, title, lang }) => [id, area, title, lang])).toEqual([
      ['menue-zaehler.zaehlen', 'general', 'Zählen', 'de'],
      ['menue-zaehler.zeigen', 'view', 'Show count', 'en']
    ])
    const darwin = fakeApi().host.id === 'darwin'
    expect(store.entries('de').find(({ id }) => id === 'zweiter')?.keysTaken).toEqual(
      darwin ? ['Cmd+Alt+K', 'Cmd+Alt+J'] : ['Ctrl+Alt+K', 'Ctrl+Alt+J']
    )
    expect(store.entries('de').find(({ id }) => id === 'menue-zaehler')?.keysTaken).toBeUndefined()
  })

  it('abgeschaltet: keine Kürzel, kein Eintrag in der Übersicht', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { 'menue-zaehler': 'off' } }
    expect(store.keyParts('de')).toMatchObject({ triggers: [], added: [] })
  })
})

describe('Statuswort (erweiterungen/28)', () => {
  it('vor dem ersten Gebrauch keins, und keins lädt das Bündel', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    expect(store.statusWords('de')).toEqual([])
    expect(loadBundle).not.toHaveBeenCalled()
  })

  it('status.set im Bündel setzt das Wort aus dem eigenen Katalog; ein fremdes ist unknown-word', async () => {
    const results: unknown[] = []
    loadBundle.mockResolvedValue({
      default: {
        commands: {
          zaehlen: async ({ api }: ExtensionContext) => {
            results.push(await api.status.set('counted'), await api.status.set('fremd'))
          }
        }
      }
    })
    const store = useUserExtensionsStore()
    await store.load()
    await store.run('menue-zaehler', 'zaehlen')
    expect(results).toEqual([{ set: true }, { reason: 'unknown-word' }])
    expect(store.statusWords('de')).toEqual([{ id: 'menue-zaehler', text: 'gezählt', lang: 'de', name: 'Menü-Zähler' }])
    expect(store.statusWords('en')[0]).toMatchObject({ text: 'counted', lang: 'en' })
  })

  it('vom Haupt-Teil: nur das Wort der eigenen Instanz; mit null weg; aus der Liste beim Öffnen', async () => {
    listed([{ id: 'menue-zaehler', place: 'user', state: { kind: 'ready' }, manifest: mitMenue, status: 'cleared' }])
    const store = useUserExtensionsStore()
    const stop = store.listen()
    await store.load()
    expect(store.statusWords('de').map(({ text }) => text)).toEqual(['cleared'])
    fakeApi().emit('userExtensions.status', { key: 'menue-zaehler.f1', word: 'counted' })
    expect(store.statusWords('de').map(({ text }) => text)).toEqual(['cleared'])
    fakeApi().emit('userExtensions.status', { key: 'menue-zaehler', word: 'counted' })
    expect(store.statusWords('de').map(({ text }) => text)).toEqual(['gezählt'])
    fakeApi().emit('userExtensions.status', { key: 'menue-zaehler', word: null })
    expect(store.statusWords('de')).toEqual([])
    stop()
  })

  it('abschalten nimmt das Wort weg; wieder an steht keins', async () => {
    listed([{ id: 'menue-zaehler', place: 'user', state: { kind: 'ready' }, manifest: mitMenue, status: 'counted' }])
    const store = useUserExtensionsStore()
    await store.load()
    expect(store.statusWords('en')).toHaveLength(1)
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { 'menue-zaehler': 'off' } }
    await vi.waitFor(() => expect(store.statusWords('en')).toEqual([]))
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: {} }
    await Promise.resolve()
    expect(store.statusWords('en')).toEqual([])
  })
})

it('Hauptteil und Fenster melden getrennt den Zustand der eigenen Instanz, ohne sie für die Liste zu starten', async () => {
  const id = mitMenue.id
  listed([
    {
      id,
      place: 'folder',
      scope: 'f1',
      state: { kind: 'ready' },
      manifest: { ...mitMenue, main: 'dist/main.js' },
      lifecycle: 'registered'
    }
  ])
  const store = useUserExtensionsStore()
  const stop = store.listen()
  const entry = () => store.entries('de')[0]
  await store.load()
  expect(entry()).toMatchObject({ instance: id + '.f1', mainState: 'registered', rendererState: 'ready' })
  fakeApi().emit('userExtensions.lifecycle', { key: id + '.f2', lifecycle: 'active' })
  expect(entry()?.mainState).toBe('registered')
  const reading = store.load()
  fakeApi().emit('userExtensions.lifecycle', { key: id + '.f1', lifecycle: 'ready' })
  await reading
  expect(entry()?.mainState).toBe('ready')
  expect(loadBundle).not.toHaveBeenCalled()
  loadBundle.mockResolvedValue({ default: { commands: { zaehlen: () => {} } } })
  await store.run(id, 'zaehlen')
  expect(entry()).toMatchObject({ mainState: 'ready', rendererState: 'active' })
  fakeApi().emit('userExtensions.lifecycle', { key: id + '.f1', lifecycle: 'active' })
  expect(entry()?.mainState).toBe('active')
  useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { [id]: 'off' } }
  expect(entry()?.mainState).toBeUndefined()
  expect(entry()?.rendererState).toBeUndefined()
  stop()
})

it('ein alter Fensterkontext kann nach Wiederanmeldung weder Befehle auslösen noch das Statuswort überschreiben', async () => {
  const commands = vi.fn()
  const contexts: ExtensionContext[] = []
  loadBundle.mockResolvedValue({
    default: {
      activate: (context: ExtensionContext) => {
        contexts.push(context)
      },
      commands: { zaehlen: commands }
    }
  })
  const store = useUserExtensionsStore()
  await store.load()
  await store.run(mitMenue.id, 'zaehlen')
  await store.reload(mitMenue.id)
  await store.run(mitMenue.id, 'zaehlen')
  await contexts[0]?.api.status.set('counted')
  await contexts[0]?.api.commands.run(mitMenue.id + '.zaehlen')
  expect(commands).toHaveBeenCalledTimes(2)
  expect(store.statusWords('de')).toEqual([])
})
