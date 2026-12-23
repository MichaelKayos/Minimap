/**
 * Neuladen im Entwicklermodus (erweiterungen/13, Q25): „Neu laden“ im Fenster und `reload_extension` eines Agenten
 * lesen die Liste neu; das Renderer-Bündel der Erweiterung endet und lädt beim nächsten Gebrauch frisch, unter neuer
 * Adresse (sonst gäbe das Fenster das alte Modul aus seinem Speicher zurück). Andere Erweiterungen bleiben.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { contract } from '@src/shared/contract'
import type { OutputOf } from '@src/shared/contract/define'
import { extensionId } from '@src/shared/contract/events/extension-switch'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { fakeApi } from '../../../api-module'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

const manifest = (id: string) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  contributes: { commands: { zaehlen: { title: 'count' } } },
  messages: { en: { count: 'Count' } }
})

let api: ReturnType<typeof fakeApi>
const listed = vi.fn()

beforeEach(() => {
  setActivePinia(createPinia())
  loadBundle.mockReset()
  loadBundle.mockResolvedValue({ default: { commands: { zaehlen: () => {} } } })
  listed.mockReset()
  api = fakeApi()
  api.answer(contract.userExtensions.list, () => {
    listed()
    return [
      { id: 'kosten', place: 'user', state: { kind: 'ready' }, manifest: manifest('kosten'), development: true },
      { id: 'andere', place: 'user', state: { kind: 'ready' }, manifest: manifest('andere') }
    ]
  })
})

describe('Neuladen einer Erweiterung (erweiterungen/13)', () => {
  it('„Neu laden“ liest die Liste neu; das Bündel lädt beim nächsten Gebrauch unter neuer Adresse', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    await store.run('kosten', 'zaehlen')
    await store.run('andere', 'zaehlen')
    await store.reload('kosten')
    expect(listed).toHaveBeenCalledTimes(2)
    await store.run('kosten', 'zaehlen')
    await store.run('andere', 'zaehlen')
    expect(loadBundle.mock.calls.map(([url]) => url)).toEqual([
      'minimap-extension://kosten/dist/renderer.js',
      'minimap-extension://andere/dist/renderer.js',
      'minimap-extension://kosten/dist/renderer.js?reload=1'
    ])
  })

  it('nach reload_extension eines Agenten lädt jedes Fenster neu', async () => {
    const store = useUserExtensionsStore()
    const stop = store.listen()
    await store.load()
    await store.run('kosten', 'zaehlen')
    api.emitEvent('extension.reloaded', { extension: v.parse(extensionId, 'kosten'), kind: 'user' })
    await vi.waitFor(() => expect(listed).toHaveBeenCalledTimes(2))
    await store.run('kosten', 'zaehlen')
    expect(loadBundle).toHaveBeenLastCalledWith('minimap-extension://kosten/dist/renderer.js?reload=1')
    stop()
  })

  it('die Einträge tragen die Marke des Entwicklungsordners', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    expect(store.entries('de').map(({ id, development }) => ({ id, development }))).toEqual([
      { id: 'kosten', development: true },
      { id: 'andere', development: undefined }
    ])
  })
})

describe('Zwei Lesungen zugleich', () => {
  it('wer auf eine überholte Lesung wartet, sieht danach den Stand der neuesten (Vertrauensfrage beim Öffnen)', async () => {
    type Listed = OutputOf<typeof contract.userExtensions.list>
    let answerSecond: (value: Listed) => void = () => {}
    const answers: Promise<Listed>[] = [Promise.resolve([]), new Promise<Listed>((done) => (answerSecond = done))]
    api.answer(contract.userExtensions.list, () => answers.shift() ?? Promise.resolve([]))
    const store = useUserExtensionsStore()
    // Die erste Antwort kommt zuerst, ist aber schon überholt: Ihr Aufrufer wartet auf die zweite.
    const seen = store.load().then(() => store.list.map(({ id }) => id))
    const second = store.load()
    await new Promise((done) => setTimeout(done, 0))
    answerSecond([{ id: 'neu', place: 'folder', state: { kind: 'untrusted' }, hash: 'a'.repeat(64) }])
    expect(await seen).toEqual(['neu'])
    await second
  })
})
