import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, it, expect } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { fakeApi } from '../../../api-module'

beforeEach(async () => {
  setActivePinia(createPinia())
  const scope = effectScope()
  const api = fakeApi()
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  api.answer(browser.save, () => true)
  api.answer(browser.closeTab, () => undefined)
  api.app.checkingLeave.mockImplementation(() => undefined as never)
  api.app.answerLeave.mockImplementation(() => undefined as never)
  const tabs = useBrowserTabsStore()
  // Das Studio meldet seinen Sprung zur Seite an (erweiterungen/30).
  useStudioStore()
  scope.run(() => {
    tabs.follow()
    useEditingStore().follow()
  })
  const prototype = 'pr-01m9fh5nt0garhjtdh'
  await tabs.openTab({ kind: 'file', path: 'test.html' }, { prototypeId: prototype })
  tabs.setDraft('Gesichert', {
    id: 'an-01m9j631vryj1tbam6',
    prototype,
    route: '/',
    viewport: { width: 390, height: 844 },
    area: { x: 0, y: 10, width: 100, height: 50, scrollY: 0 },
    captureId: 'cp-01m9k00000000000aa'
  })
  await flushPromises()
  api.answer(browser.save, () => false)
  tabs.setDraft('Nicht verlieren')
  await flushPromises()
  return () => scope.stop()
})

it('schützt nach abgebrochenem Tab-Schluss auch den Entwurf beim Fensterende', async () => {
  const tabs = useBrowserTabsStore()
  const dialogs = useDialogsStore()
  const closing = tabs.closeTab(tabs.activeId!)
  await flushPromises()
  dialogs.answer(false)
  await closing
  const api = fakeApi()
  api.emit('app.leaveRequested', 42)
  await flushPromises()
  expect(api.app.answerLeave).not.toHaveBeenCalled()
  dialogs.answer(false)
  await flushPromises()
  expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 42, allowed: false })
  expect(tabs.draft?.text).toBe('Nicht verlieren')
})

async function ask() {
  fakeApi().emit('app.leaveRequested', 7)
  await flushPromises()
  const dialogs = useDialogsStore()
  expect(dialogs.question?.name).toBe('studio-draft-leave')
  return dialogs
}

function discard() {
  const dialogs = useDialogsStore()
  const choice = dialogs.question!.alternative!
  dialogs.answer(false)
  choice.choose()
}

it('hält beim Verwerfen bis zum tatsächlichen Verlassen den Text und die Aufnahme vor', async () => {
  const tabs = useBrowserTabsStore()
  const api = fakeApi()
  await ask()
  discard()
  await flushPromises()
  expect(api.app.answerLeave).toHaveBeenCalledWith({ requestId: 7, allowed: true })
  expect(tabs.draft?.text).toBe('Nicht verlieren')
  expect(tabs.unsaved).toBe(true)
  expect(tabs.draft?.note?.captureId).toBe('cp-01m9k00000000000aa')
  expect(api.browser.discardCapture).not.toHaveBeenCalled()
  tabs.setDraft('Nachtrag während der Shell-Frage')
  await flushPromises()
  expect(api.app.answerLeave).toHaveBeenLastCalledWith({ requestId: 7, allowed: false })
  expect(tabs.unsaved).toBe(true)
})

it('verwirft keine Eingabe, die während der Frage hinzukommt', async () => {
  await ask()
  useBrowserTabsStore().setDraft('Später')
  discard()
  await flushPromises()
  expect(fakeApi().app.answerLeave).toHaveBeenCalledExactlyOnceWith({ requestId: 7, allowed: false })
  expect(useBrowserTabsStore().draft?.text).toBe('Später')
})

it('sichert beim erneuten Versuch die jüngste Fassung und widerruft auch danach bei weiterer Eingabe', async () => {
  const dialogs = await ask()
  const tabs = useBrowserTabsStore()
  tabs.setDraft('Später')
  const api = fakeApi()
  api.answer(browser.save, () => true)
  dialogs.answer(true)
  await flushPromises()
  expect(tabs.unsaved).toBe(false)
  expect(api.browser.save.mock.calls.at(-1)?.[0].draft?.text).toBe('Später')
  expect(api.app.answerLeave).toHaveBeenCalledExactlyOnceWith({ requestId: 7, allowed: true })
  tabs.setDraft('Noch später')
  expect(api.app.answerLeave).toHaveBeenLastCalledWith({ requestId: 7, allowed: false })
})

it('behält nach verweigerter Dateifreigabe den Kommentar und fragt beim nächsten Beenden erneut', async () => {
  useEditingStore().addLeaveCheck(async () => false)
  await ask()
  discard()
  await flushPromises()
  expect(fakeApi().app.answerLeave).toHaveBeenCalledExactlyOnceWith({ requestId: 7, allowed: false })
  expect(useBrowserTabsStore().draft?.text).toBe('Nicht verlieren')
  fakeApi().emit('app.leaveRequested', 8)
  await flushPromises()
  expect(useDialogsStore().question?.name).toBe('studio-draft-leave')
  useDialogsStore().answer(false)
  await flushPromises()
})

it('behält beim Verlassen des Studios die Seite und die Aufnahme, wenn das Speichern scheitert', async () => {
  const view = useViewStore()
  const transition = view.navigate({ type: 'page', kind: 'archive' })
  await flushPromises()
  expect(useDialogsStore().question).toBeDefined()
  useDialogsStore().answer(false)
  expect(await transition).toBe(false)
  expect(view.page).toBe('studio')
  expect(useBrowserTabsStore().draft?.note?.captureId).toBe('cp-01m9k00000000000aa')
})

it('beendet bei verspätetem Erfolg und neuer fehlgeschlagener Eingabe das Fenster nicht', async () => {
  const api = fakeApi()
  let release!: () => void
  const delayed = new Promise<boolean>((resolve) => {
    release = () => resolve(true)
  })
  api.answer(browser.save, ({ draft }) => (draft?.text === 'Nicht verlieren' ? delayed : false))
  api.emit('app.leaveRequested', 17)
  await flushPromises()
  useBrowserTabsStore().setDraft('Später')
  release()
  await flushPromises()
  expect(api.app.answerLeave).not.toHaveBeenCalled()
  expect(useBrowserTabsStore().unsaved).toBe(true)
  useDialogsStore().answer(false)
  await flushPromises()
  expect(api.app.answerLeave).toHaveBeenCalledExactlyOnceWith({ requestId: 17, allowed: false })
})
