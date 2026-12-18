/**
 * Der Entwicklermodus im Fenster (erweiterungen/13, Q25, Q36): Schalter und Ordnerwahl gehen an den Hauptprozess; ein
 * Ordner, der nicht der einer Erweiterung ist, oder ein Fehler steht als leiser Hinweis. „Neue Erweiterung…“ öffnet den Dialog „Neue Session“ mit
 * der Vorlage: Name, erste Nachricht und `extension: { id, place: 'folder' }`, also mit dem Werkzeugsatz „extensions“.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { m } from '@src/renderer/src/composables/use-i18n'
import { dialogRequest } from '@src/renderer/src/sessions/dialog-preset'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useExtensionDevelopmentStore } from '@src/renderer/src/stores/extension-development'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { fakeApi } from '../../../api-module'

let api: ReturnType<typeof fakeApi>
let state: { on: boolean; folder?: string; here: boolean }

beforeEach(() => {
  setActivePinia(createPinia())
  api = fakeApi()
  state = { on: false, here: false }
  api.answer(contract.extensionDevelopment.state, () => state)
  api.answer(contract.extensionDevelopment.setOn, ({ on }) => {
    state = { ...state, on }
    return { saved: true }
  })
})

describe('Entwicklermodus im Fenster (erweiterungen/13)', () => {
  it('liest den Stand und schaltet über den Hauptprozess', async () => {
    const store = useExtensionDevelopmentStore()
    await store.load()
    expect(store.state).toEqual({ on: false, here: false })
    await store.setOn(true)
    expect(api.extensionDevelopment.setOn).toHaveBeenCalledWith({ on: true })
    expect(store.state.on).toBe(true)
  })

  it('der gewählte Ordner steht danach da; einer ohne Erweiterung ist ein leiser Hinweis, Abbrechen nichts', async () => {
    const store = useExtensionDevelopmentStore()
    const notices = useNoticesStore()
    api.answer(contract.extensionDevelopment.chooseFolder, () => ({ reason: 'cancelled' }))
    await store.chooseFolder()
    expect(notices.notice).toBeUndefined()
    api.answer(contract.extensionDevelopment.chooseFolder, () => ({ reason: 'not-extension-folder' }))
    await store.chooseFolder()
    expect(notices.notice?.text).toBe(m().extensions.developer.notExtensionFolder)
    api.answer(contract.extensionDevelopment.chooseFolder, () => {
      state = { ...state, folder: '/home/ada/code/kosten/.minimap/extensions/kosten' }
      return { folder: '/home/ada/code/kosten/.minimap/extensions/kosten' }
    })
    await store.chooseFolder()
    expect(store.state.folder).toBe('/home/ada/code/kosten/.minimap/extensions/kosten')
  })

  it('„Neue Erweiterung…“ öffnet „Neue Session“ mit der Vorlage und dem Werkzeugsatz für genau diese Erweiterung', async () => {
    const store = useExtensionDevelopmentStore()
    const dialogs = useDialogsStore()
    expect(store.newExtension('Kein Name')).toBe(false)
    expect(dialogs.open).toBeUndefined()
    expect(store.newExtension('kosten')).toBe(true)
    await flushPromises()
    const open = dialogs.open
    if (open?.kind !== 'new-session') throw new Error('Dialog „Neue Session“ erwartet')
    expect(open.preset).toMatchObject({
      name: m().extensions.developer.sessionName('kosten'),
      prompt: m().extensions.developer.prompt('kosten'),
      extension: { id: 'kosten', place: 'folder' }
    })
    const sent = dialogRequest({ folder: '', name: 'Kosten', prompt: 'los' }, open.preset)
    expect(sent.extension).toEqual({ id: 'kosten', place: 'folder' })
    expect(sent.studio).toBeUndefined()
  })
})
