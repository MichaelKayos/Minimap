import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

let dialogs: ReturnType<typeof useDialogsStore>
let newSessions: ReturnType<typeof useNewSessionStore>
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  dialogs = useDialogsStore()
  newSessions = useNewSessionStore()
})

it('sperrt das Feld nur aus dem Dateimenü der Vorschau', async () => {
  const menu = useEntryMenuStore()
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  const viewPanes = useViewPanesStore()
  menu.follow()
  await viewOpen.showAlone({ kind: 'file', path: 'a.md' })
  const pane = view.activePane
  menu.showEntryMenu('a.md', undefined, false)
  expect(api.explorer.showMenu.mock.lastCall?.[0]).not.toHaveProperty('paneLocked')
  menu.showEntryMenu('a.md', undefined, false, { pane })
  expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ paneLocked: false }))
  api.emit('explorer.paneLockChosen', 'a.md')
  expect(viewPanes.isPaneLocked(pane)).toBe(true)
  menu.showEntryMenu('a.md', undefined, false, { pane })
  expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ paneLocked: true }))
})

it('lädt die Datei nur aus dem Kopfmenü der Vorschau neu, die das Menü zeigte', async () => {
  const menu = useEntryMenuStore()
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  menu.follow()
  await viewOpen.showAlone({ kind: 'file', path: 'a.md' })
  const reload = vi.fn()
  menu.showEntryMenu('a.md', undefined, false)
  expect(api.explorer.showMenu.mock.lastCall?.[0]).not.toHaveProperty('reload')
  menu.showEntryMenu('a.md', undefined, false, { pane: view.activePane, reload })
  expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ reload: true }))
  // Eine Wahl zu einer anderen Datei gehört nicht zu diesem Menü.
  api.emit('explorer.reloadChosen', 'b.md')
  expect(reload).not.toHaveBeenCalled()
  menu.showEntryMenu('a.md', undefined, false, { pane: view.activePane, reload })
  api.emit('explorer.reloadChosen', 'a.md')
  expect(reload).toHaveBeenCalledOnce()
  // Nur einmal je Menü.
  api.emit('explorer.reloadChosen', 'a.md')
  expect(reload).toHaveBeenCalledOnce()
})

describe('Datei suchen über Dialogen (dateien/23, mit der Suche der App seit suche/04)', () => {
  it('öffnet sich ohne Dialog', () => {
    dialogs.openAppSearch('files')
    expect(dialogs.open?.kind === 'app-search').toBe(true)
    dialogs.close('app-search')
    expect(dialogs.open?.kind === 'app-search').toBe(false)
  })

  it('öffnet sich nicht über dem Dialog „Neue Session“', () => {
    newSessions.openDialog()
    expect(dialogs.open?.kind === 'new-session').toBe(true)
    dialogs.openAppSearch('files')
    expect(dialogs.open?.kind === 'app-search').toBe(false)
  })

  it('öffnet sich nicht über einem Dialog, den der Store nicht kennt, wohl aber über einem Menü (Stapel, user-interface/03)', () => {
    const overlays = useOverlaysStore()
    const menu = overlays.open('menu')
    dialogs.openAppSearch('files')
    expect(dialogs.open?.kind === 'app-search').toBe(true)
    dialogs.close('app-search')
    overlays.close(menu)
    overlays.open('dialog')
    dialogs.openAppSearch('files')
    expect(dialogs.open?.kind === 'app-search').toBe(false)
  })

  it('„Datei suchen“ aus dem Menü des Hauptprozesses folgt derselben Regel', () => {
    dialogs.follow()
    const request = (): void => api.emit('app.commandRequested', 'file-search')
    newSessions.openDialog()
    request()
    expect(dialogs.open?.kind === 'app-search').toBe(false)
    dialogs.close('new-session')
    request()
    expect(dialogs.open?.kind === 'app-search').toBe(true)
  })

  it('„Neue Session“ schließt eine offene Suche', () => {
    dialogs.openAppSearch('files')
    newSessions.openDialog()
    expect(dialogs.open?.kind === 'app-search').toBe(false)
    expect(dialogs.open?.kind === 'new-session').toBe(true)
  })
})
