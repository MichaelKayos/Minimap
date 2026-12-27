import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { isStudioId } from '@src/shared/studio/ids'
import { dialogRequest } from '@src/renderer/src/sessions/dialog-preset'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

let api: FakeApi
let scope: EffectScope

beforeEach(() => {
  api = fakeApi()
  api.answer(contract.studioDesignSystems.show, () => undefined)
  api.answer(contract.studio.assign, () => ({ ok: true }))
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  setActivePinia(createPinia())
  scope = effectScope()
  scope.run(() => {
    useStudioDesignSystemsStore().follow()
    useStudioStore().follow()
  })
})

afterEach(() => scope.stop())

const shownPreset = () => {
  const open = useDialogsStore().open
  return open?.kind === 'new-session' ? open.preset : undefined
}

describe('„Aus Beschreibung“ und „Aus dem Projekt ableiten“ (design-systems/06, D8, D21)', () => {
  it('öffnen „Neue Session“ mit Name, Startauftrag und neuer ID; Abbrechen legt nichts an', async () => {
    useStudioDesignSystemsStore().requestAdd('derive')
    const preset = shownPreset()
    expect(preset).toMatchObject({ name: 'Projektstil', createPrototype: true, designSystem: { from: 'derive' } })
    const id = preset!.designSystem!.id
    expect(isStudioId('ds', id) && isStudioId('pr', preset!.prototype)).toBe(true)
    expect(preset!.prompt).toContain(`.minimap/studio/design-systems/${id}/DESIGN.md`)
    expect(preset!.prompt).toContain(`.minimap/studio/design-systems/${id}/preview.html`)
    expect(useStudioDesignSystemsStore().dialog).toBeUndefined()
    useDialogsStore().close('new-session')
    useStudioDesignSystemsStore().requestAdd('describe')
    expect(shownPreset()).toMatchObject({ name: 'Neues Designsystem', designSystem: { from: 'describe' } })
    expect(shownPreset()!.designSystem!.id).not.toBe(id)
    await flushPromises()
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(api.studioDesignSystems.create).not.toHaveBeenCalled()
  })

  it('legen Ordner und Datei erst nach dem Start an, mit dem Namen der Session, und ordnen sie zu', async () => {
    api.answer(contract.studioDesignSystems.create, () => ({ ok: true }))
    useStudioDesignSystemsStore().requestAdd('describe')
    const preset = shownPreset()!
    const sent = dialogRequest({ folder: '', name: '  Abend  ', prompt: preset.prompt }, preset)
    useDialogsStore().close('new-session')
    expect(sent).toMatchObject({ studio: true, studioLaunch: { create: true, designSystem: { name: 'Abend' } } })
    api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('neu') }))
    await useNewSessionStore().startNewSession(sent)
    await flushPromises()
    const { id } = preset.designSystem!
    expect(api.studioDesignSystems.create).toHaveBeenCalledWith({ id, record: preset.prototype, name: 'Abend' })
    expect(api.studio.create).not.toHaveBeenCalled()
    expect(api.studio.assign).toHaveBeenCalledWith({ id: preset.prototype, expected: null, session: 'neu' })
    expect(useStudioStore().selected).toBe(preset.prototype)
  })
})

describe('Importieren, Duplizieren, Einrichten ohne Session (design-systems/06, D29)', () => {
  it('legt mit den IDs des Dialogs an, schließt ihn und öffnet das neue Designsystem', async () => {
    const store = useStudioDesignSystemsStore()
    api.answer(contract.studioDesignSystems.import, () => ({ ok: true }))
    store.requestAdd('import')
    expect(await store.importDesign({ project: 'DESIGN.md' }, 'Wurzel')).toBeUndefined()
    const sent = api.studioDesignSystems.import.mock.calls[0]![0]
    expect(sent).toMatchObject({ name: 'Wurzel', source: { project: 'DESIGN.md' } })
    expect(isStudioId('ds', sent.id) && isStudioId('pr', sent.record)).toBe(true)
    expect(store.dialog).toBeUndefined()
    expect(useStudioStore().selected).toBe(sent.record)
    await flushPromises()
    expect(api.browser.openTab).toHaveBeenCalledWith(
      expect.objectContaining({
        prototypeId: sent.record,
        source: { kind: 'file', path: `.minimap/studio/design-systems/${sent.id}/preview.html` }
      })
    )
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('ein zweiter Klick im selben Dialog nimmt dieselben IDs und zeigt den Grund; ein neuer Dialog neue', async () => {
    const store = useStudioDesignSystemsStore()
    api.answer(contract.studioDesignSystems.link, () => ({ reason: 'exists' }))
    store.requestSetup('DESIGN.md')
    expect(await store.linkInPlace('DESIGN.md', 'Wurzel')).toBe('exists')
    expect(await store.linkInPlace('DESIGN.md', 'Wurzel')).toBe('exists')
    const [first, second] = api.studioDesignSystems.link.mock.calls.map(([input]) => input)
    expect(second).toEqual(first)
    expect(store.dialog).toEqual({ kind: 'setup', path: 'DESIGN.md' })
    store.requestDuplicate('ds-01m9ka00000000000a')
    api.answer(contract.studioDesignSystems.duplicate, () => ({ ok: true }))
    await store.duplicate('ds-01m9ka00000000000a', 'Kopie')
    expect(api.studioDesignSystems.duplicate.mock.calls[0]![0].id).not.toBe(first!.id)
  })

  it('„Andere Datei …“: abgebrochen nichts, sonst Pfad und Name', async () => {
    const store = useStudioDesignSystemsStore()
    api.answer(contract.studioDesignSystems.chooseFile, () => ({ reason: 'cancelled' }))
    expect(await store.chooseFile()).toBeUndefined()
    api.answer(contract.studioDesignSystems.chooseFile, () => ({ path: '/a/marke.md', name: 'Marke' }))
    expect(await store.chooseFile()).toEqual({ path: '/a/marke.md', name: 'Marke' })
  })
})
