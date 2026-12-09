import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDialogsStore } from '../../../../../src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '../../../../../src/renderer/src/stores/new-session'
import { useOverlaysStore } from '../../../../../src/renderer/src/stores/overlays'

/** Die Brücke zum Hauptprozess, nur mit dem, was der Store hier braucht. */
const api = vi.hoisted(() => {
  const listen = () => vi.fn()
  return {
    host: { id: 'win32' as const },
    terminal: { showElsewhere: vi.fn(), onShow: listen(), onExit: vi.fn() },
    sessions: { showMenu: vi.fn(), onMenuChosen: listen(), onProgress: listen(), onStopQuestion: listen() },
    newSession: { start: vi.fn(), onRequested: listen(), onDialogRequested: listen() },
    search: { onRequested: listen() },
    explorer: {
      showMenu: vi.fn(),
      onInsertChosen: listen(),
      onBesideChosen: listen(),
      onActivateChosen: listen(),
      onNewSessionChosen: listen(),
      onDeleteChosen: listen(),
      delete: vi.fn()
    },
    app: { onLeaveRequested: vi.fn(), answerLeave: vi.fn(), focusWindow: vi.fn() },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

let dialogs: ReturnType<typeof useDialogsStore>
let newSessions: ReturnType<typeof useNewSessionStore>
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  dialogs = useDialogsStore()
  newSessions = useNewSessionStore()
})

describe('Datei suchen über Dialogen (dateien/23)', () => {
  it('öffnet sich ohne Dialog', () => {
    dialogs.openSearch()
    expect(dialogs.searchOpen).toBe(true)
    dialogs.closeSearch()
    expect(dialogs.searchOpen).toBe(false)
  })

  it('öffnet sich nicht über dem Dialog „Neue Session“', () => {
    newSessions.openDialog()
    expect(dialogs.dialogOpen).toBe(true)
    dialogs.openSearch()
    expect(dialogs.searchOpen).toBe(false)
  })

  it('öffnet sich nicht über einem Dialog, den der Store nicht kennt, wohl aber über einem Menü (Stapel, technik/137)', () => {
    const overlays = useOverlaysStore()
    const menu = overlays.open('menu')
    dialogs.openSearch()
    expect(dialogs.searchOpen).toBe(true)
    dialogs.closeSearch()
    overlays.close(menu)
    overlays.open('dialog')
    dialogs.openSearch()
    expect(dialogs.searchOpen).toBe(false)
  })

  it('„Datei suchen“ aus dem Menü des Hauptprozesses folgt derselben Regel', () => {
    dialogs.follow()
    const request = api.search.onRequested.mock.calls[0]![0] as () => void
    newSessions.openDialog()
    request()
    expect(dialogs.searchOpen).toBe(false)
    dialogs.closeDialog()
    request()
    expect(dialogs.searchOpen).toBe(true)
  })

  it('„Neue Session“ schließt eine offene Suche', () => {
    dialogs.openSearch()
    newSessions.openDialog()
    expect(dialogs.searchOpen).toBe(false)
    expect(dialogs.dialogOpen).toBe(true)
  })
})
