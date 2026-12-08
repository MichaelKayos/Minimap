import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'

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
      onNewSessionChosen: listen(),
      onDeleteChosen: listen(),
      delete: vi.fn()
    },
    app: { onLeaveRequested: vi.fn(), answerLeave: vi.fn(), focusWindow: vi.fn() },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

let store: ReturnType<typeof useTerminalsStore>
/** Ein modaler Dialog steht im Dokument, den dieser Stand nicht kennt. */
let modalOpen: boolean
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  store = useTerminalsStore()
  modalOpen = false
  // Im Node-Test gibt es kein Dokument: Es antwortet nur auf die Frage nach einem modalen Dialog.
  vi.stubGlobal('document', { querySelector: (selector: string) => (selector === 'dialog:modal' && modalOpen ? {} : null) })
})
afterEach(() => vi.unstubAllGlobals())

describe('Datei suchen über Dialogen (dateien/23)', () => {
  it('öffnet sich ohne Dialog', () => {
    store.openSearch()
    expect(store.searchOpen).toBe(true)
    store.closeSearch()
    expect(store.searchOpen).toBe(false)
  })

  it('öffnet sich nicht über dem Dialog „Neue Session“', () => {
    store.openDialog()
    expect(store.dialogOpen).toBe(true)
    store.openSearch()
    expect(store.searchOpen).toBe(false)
  })

  it('öffnet sich nicht über einem Dialog, den der Store nicht kennt', () => {
    modalOpen = true
    store.openSearch()
    expect(store.searchOpen).toBe(false)
  })

  it('„Datei suchen“ aus dem Menü des Hauptprozesses folgt derselben Regel', () => {
    store.follow()
    const request = api.search.onRequested.mock.calls[0]![0] as () => void
    store.openDialog()
    request()
    expect(store.searchOpen).toBe(false)
    store.closeDialog()
    request()
    expect(store.searchOpen).toBe(true)
  })

  it('„Neue Session“ schließt eine offene Suche', () => {
    store.openSearch()
    store.openDialog()
    expect(store.searchOpen).toBe(false)
    expect(store.dialogOpen).toBe(true)
  })
})
