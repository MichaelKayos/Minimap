/** Der Dev-Browser aus der Session im Fenster (agent-driven-interactions/61): Bitte des Hauptprozesses und Einstieg. */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useNativeReadingStore } from '@src/renderer/src/stores/native-reading'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useStudioDevStore } from '@src/renderer/src/stores/studio-dev'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

const prototypeId = 'pr-01m9fht620fjwa6c2v'
const source = { kind: 'file' as const, path: 'docs/a.html' }
const session = sid('aaaaaaaa-1111-4111-8111-111111111111')

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  setActivePinia(createPinia())
})

describe('Dev-Browser im Fenster (agent-driven-interactions/61)', () => {
  it('zeigt den Prototyp der Bindung und meldet shown; ein zweites Mal holt denselben Tab zurück', async () => {
    // Die Session mit Composer und Anhang: Die Anordnung wird nur geparkt, nicht ersetzt.
    const draft = useNativeChatStore().draftFor(session)
    draft.text = 'Mein Entwurf'
    draft.attachments = [new File(['a'], 'skizze.png')]
    // Die Leseposition im Gespräch (61/5): mitten im Verlauf, nicht am Ende.
    const place = { atEnd: false as const, rowId: 'row-7', offset: 12, scrollTop: 480 }
    useNativeReadingStore().keep(session, { place, focus: { kind: 'composer', start: 3, end: 3 } })
    const navigate = vi.spyOn(useViewStore(), 'navigatePluginPage').mockResolvedValue(true)
    // Der Store des Studios meldet die Seite für Browser-Tabs an (`onStudioTab`), wie sein Renderer-Teil beim Start.
    useStudioStore()
    useStudioDevStore().follow()
    api.emit('studioDev.show', { view: 'dv-1', prototypeId, source })
    await flushPromises()
    expect(api.browser.openTab).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ source, prototypeId }))
    expect(api.studioDev.shown).toHaveBeenCalledWith({ view: 'dv-1', outcome: 'shown' })
    expect(useStudioStore().selected).toBe(prototypeId)
    // Die Seite des Studios über seine Erweiterung (erweiterungen/36): Die Anordnung wird geparkt, nicht ersetzt.
    expect(navigate).toHaveBeenCalledWith('studio')
    expect(useNativeChatStore().draftFor(session)).toMatchObject({ text: 'Mein Entwurf' })
    expect(
      useNativeChatStore()
        .draftFor(session)
        .attachments.map((file) => file.name)
    ).toEqual(['skizze.png'])
    expect(useNativeReadingStore().of(session)).toEqual({ place, focus: { kind: 'composer', start: 3, end: 3 } })
    api.emit('studioDev.show', { view: 'dv-1', prototypeId, source })
    await flushPromises()
    expect(useBrowserTabsStore().tabs).toHaveLength(1)
    expect(api.browser.openTab).toHaveBeenCalledOnce()
  })

  it('ein offener Entwurf im Studio bleibt, auch einer, der erst beim Laden kommt: keine Rückfrage, kein Tab', async () => {
    const tab = { source: { kind: 'file' as const, path: 'x.html' }, viewport: { preset: 'fit' as const } }
    api.browser.restore.mockResolvedValue({ tabs: [tab], active: 0, draft: { tab, text: 'Kommentar' } })
    const draft = useNativeChatStore().draftFor(session)
    draft.text = 'Mein Entwurf'
    draft.attachments = [new File(['a'], 'skizze.png')]
    useStudioDevStore().follow()
    api.emit('studioDev.show', { view: 'dv-1', prototypeId, source })
    await flushPromises()
    expect(api.browser.openTab).not.toHaveBeenCalled()
    expect(api.studioDev.shown).toHaveBeenCalledWith({ view: 'dv-1', outcome: 'draft-open' })
    expect(useBrowserTabsStore().draft).toMatchObject({ text: 'Kommentar' })
    expect(useDialogsStore().open).toBeUndefined()
    // Der Composer der Session behält Text und Anhang.
    expect(useNativeChatStore().draftFor(session)).toMatchObject({ text: 'Mein Entwurf' })
    expect(
      useNativeChatStore()
        .draftFor(session)
        .attachments.map((file) => file.name)
    ).toEqual(['skizze.png'])
  })

  it('der Einstieg des Nutzers öffnet das Ziel aus dem Register oder nennt den Grund als Wort', async () => {
    api.studioDev.target.mockResolvedValueOnce({ prototypeId, source, via: { kind: 'tool' } })
    expect(await useStudioDevStore().openFor(session)).toBeUndefined()
    await flushPromises()
    expect(api.studioDev.target).toHaveBeenCalledWith({ session })
    expect(useStudioStore().selected).toBe(prototypeId)

    api.studioDev.target.mockResolvedValueOnce({ reason: 'ambiguous-prototype' })
    expect(await useStudioDevStore().openFor(session)).toBe('ambiguous-prototype')
    expect(useNoticesStore().items.at(-1)).toMatchObject({
      text: 'Dev-Browser nicht geöffnet',
      detail: 'mehrere Prototypen, im Studio wählen'
    })
  })
})

describe('Neue Fassung und Übernahme in die Nutzeransicht (agent-driven-interactions/63)', () => {
  async function bound() {
    vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
    api.browser.navigate.mockResolvedValue({ documentEpoch: 2 })
    const dev = useStudioDevStore()
    const tabs = useBrowserTabsStore()
    dev.follow()
    tabs.follow()
    api.emit('studioDev.show', { view: 'dv-1', prototypeId, source })
    await flushPromises()
    const tabId = tabs.tabs[0]!.id
    const reloads = () =>
      api.browser.navigate.mock.calls.filter(([input]) => input.tabId === tabId && input.action.kind === 'reload')
    return { dev, tabs, tabId, reloads }
  }

  it('Speichern der Datei lädt die Nutzeransicht nicht; dev_refresh bietet die Fassung an', async () => {
    const { dev, tabs, tabId, reloads } = await bound()
    api.emit('browser.sourceChanged', { tabId })
    await flushPromises()
    expect(reloads()).toEqual([])
    expect(tabs.tabs[0]).toMatchObject({ newVersion: true })
    api.emit('studioDev.version', { prototypeId, version: 2 })
    expect(dev.candidates.get(prototypeId)).toBe(2)
  })

  it('Übernehmen fragt erst nach; ist die Fassung nicht mehr die geprüfte, bleibt die Ansicht mit Grund als Wort', async () => {
    const { dev, tabs, tabId, reloads } = await bound()
    api.emit('studioDev.version', { prototypeId, version: 2 })
    dev.askAdopt(prototypeId)
    expect(dev.confirming).toBe(prototypeId)
    dev.cancelAdopt()
    expect(api.studioDev.adopt).not.toHaveBeenCalled()
    dev.askAdopt(prototypeId)
    api.studioDev.adopt.mockResolvedValueOnce({ reason: 'changed' })
    await dev.adopt()
    expect(api.studioDev.adopt).toHaveBeenCalledWith({ prototypeId, version: 2 })
    expect(reloads()).toEqual([])
    expect(dev.adoptProblem).toBe('changed')
    expect(dev.candidates.get(prototypeId)).toBe(2)
    // Ein anderer Tab ist vorn: Übernehmen lädt trotzdem genau die Nutzeransicht des Prototyps.
    await tabs.openTab({ kind: 'file', path: 'docs/b.html' })
    expect(tabs.active?.id).not.toBe(tabId)
    dev.askAdopt(prototypeId)
    api.studioDev.adopt.mockResolvedValueOnce({ ok: true })
    await dev.adopt()
    expect(reloads()).toHaveLength(1)
    expect(api.browser.navigate.mock.calls.filter(([input]) => input.action.kind === 'reload')).toHaveLength(1)
    expect(dev.candidates.has(prototypeId)).toBe(false)
  })

  it('endet die Bindung, während das Fenster noch zeigt, hält die Ansicht danach nichts fest (A7)', async () => {
    vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
    api.browser.navigate.mockResolvedValue({ documentEpoch: 2 })
    let opened!: (value: { documentEpoch: number }) => void
    api.browser.openTab.mockReturnValueOnce(new Promise((resolve) => (opened = resolve)))
    const tabs = useBrowserTabsStore()
    useStudioDevStore().follow()
    tabs.follow()
    api.emit('studioDev.show', { view: 'dv-1', prototypeId, source })
    await flushPromises()
    api.emit('studioDev.released', { view: 'dv-1', prototypeId })
    opened({ documentEpoch: 1 })
    await flushPromises()
    expect(api.studioDev.shown).toHaveBeenCalledWith({ view: 'dv-1', outcome: 'shown' })
    const tabId = tabs.tabs[0]!.id
    api.emit('browser.sourceChanged', { tabId })
    await flushPromises()
    expect(
      api.browser.navigate.mock.calls.filter(([input]) => input.tabId === tabId && input.action.kind === 'reload')
    ).toHaveLength(1)
  })

  it('nach dem Ende der Bindung lädt die Ansicht beim Speichern wieder selbst', async () => {
    const { tabId, reloads } = await bound()
    api.emit('studioDev.released', { view: 'dv-1', prototypeId })
    api.emit('browser.sourceChanged', { tabId })
    await flushPromises()
    expect(reloads()).toHaveLength(1)
  })
})
