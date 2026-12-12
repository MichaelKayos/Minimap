import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useViewStore } from '@src/renderer/src/stores/view'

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
  menu.follow()
  await view.showDetail({ kind: 'file', path: 'a.md' })
  const pane = view.activePane
  menu.showEntryMenu('a.md', undefined, false)
  expect(api.explorer.showMenu.mock.lastCall?.[0]).not.toHaveProperty('paneLocked')
  menu.showEntryMenu('a.md', undefined, false, { pane })
  expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ paneLocked: false }))
  api.emit('explorer.paneLockChosen', 'a.md')
  expect(view.isPaneLocked(pane)).toBe(true)
  menu.showEntryMenu('a.md', undefined, false, { pane })
  expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ paneLocked: true }))
})

describe('Datei suchen über Dialogen (dateien/23)', () => {
  it('öffnet sich ohne Dialog', () => {
    dialogs.openSearch()
    expect(dialogs.open?.kind === 'search').toBe(true)
    dialogs.close('search')
    expect(dialogs.open?.kind === 'search').toBe(false)
  })

  it('öffnet sich nicht über dem Dialog „Neue Session“', () => {
    newSessions.openDialog()
    expect(dialogs.open?.kind === 'new-session').toBe(true)
    dialogs.openSearch()
    expect(dialogs.open?.kind === 'search').toBe(false)
  })

  it('öffnet sich nicht über einem Dialog, den der Store nicht kennt, wohl aber über einem Menü (Stapel, technik/137)', () => {
    const overlays = useOverlaysStore()
    const menu = overlays.open('menu')
    dialogs.openSearch()
    expect(dialogs.open?.kind === 'search').toBe(true)
    dialogs.close('search')
    overlays.close(menu)
    overlays.open('dialog')
    dialogs.openSearch()
    expect(dialogs.open?.kind === 'search').toBe(false)
  })

  it('„Datei suchen“ aus dem Menü des Hauptprozesses folgt derselben Regel', () => {
    dialogs.follow()
    const request = (): void => api.emit('app.commandRequested', 'file-search')
    newSessions.openDialog()
    request()
    expect(dialogs.open?.kind === 'search').toBe(false)
    dialogs.close('new-session')
    request()
    expect(dialogs.open?.kind === 'search').toBe(true)
  })

  it('„Neue Session“ schließt eine offene Suche', () => {
    dialogs.openSearch()
    newSessions.openDialog()
    expect(dialogs.open?.kind === 'search').toBe(false)
    expect(dialogs.open?.kind === 'new-session').toBe(true)
  })
})
