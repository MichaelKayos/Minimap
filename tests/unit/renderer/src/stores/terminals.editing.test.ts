import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../src/shared/session'
import type { EditGuard } from '../../../../../src/renderer/src/explorer/edit-guard'
import { useEditingStore } from '../../../../../src/renderer/src/stores/editing'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useDialogsStore } from '../../../../../src/renderer/src/stores/dialogs'
import { useEntryMenuStore } from '../../../../../src/renderer/src/stores/entry-menu'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'
import { useNewSessionStore } from '../../../../../src/renderer/src/stores/new-session'

/** Die Brücke zum Hauptprozess, nur mit dem, was die Stores hier brauchen. */
const api = vi.hoisted(() => {
  const listen = () => vi.fn()
  return {
    host: { id: 'win32' as const },
    terminal: { showElsewhere: vi.fn(), onShow: listen(), onExit: vi.fn() },
    sessions: {
      resume: vi.fn(),
      stop: vi.fn(),
      answerStop: vi.fn(),
      showMenu: vi.fn(),
      onMenuChosen: listen(),
      onProgress: listen(),
      onStopQuestion: listen()
    },
    newSession: { start: vi.fn(), onRequested: listen(), onDialogRequested: listen() },
    search: { onRequested: listen() },
    explorer: {
      showMenu: vi.fn(),
      onInsertChosen: listen(),
      onBesideChosen: listen(), onActivateChosen: listen(),
      onNewSessionChosen: listen(),
      onDeleteChosen: listen(),
      delete: vi.fn()
    },
    clipboard: { readText: vi.fn() },
    app: { focusWindow: vi.fn(), onLeaveRequested: vi.fn(), answerLeave: vi.fn() },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

const running = (id: string): Session => ({
  id, cwd: '/umgebung', lastActivity: 0, archived: false, location: 'background', title: `Titel ${id}`
})
const ended = (id: string): Session => ({ ...running(id), location: 'nowhere' })

let store: ReturnType<typeof useTerminalsStore>
let dialogs: ReturnType<typeof useDialogsStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let mainView: ReturnType<typeof useViewStore>
let newSessions: ReturnType<typeof useNewSessionStore>
let editing: ReturnType<typeof useEditingStore>

/** „Daneben öffnen“ wie aus dem Menü einer Datei. */
function showFileBeside(path: string): void {
  entryMenu.follow()
  entryMenu.showEntryMenu(path, undefined, true)
  ;(api.explorer.onBesideChosen.mock.calls.at(-1)![0] as (chosen: { path: string; edge: 'right' | 'bottom' }) => void)({ path, edge: 'right' })
}

beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
  setActivePinia(createPinia())
  store = useTerminalsStore()
  dialogs = useDialogsStore()
  entryMenu = useEntryMenuStore()
  mainView = useViewStore()
  newSessions = useNewSessionStore()
  editing = useEditingStore()
})

/** Eine offene Datei mit Änderungen. */
function dirty(path: string, isDirty = true): EditGuard {
  return {
    path,
    name: path,
    isDirty: () => isDirty,
    canAutoSave: () => true,
    save: vi.fn(() => Promise.resolve(true)),
    autoSave: vi.fn(() => Promise.resolve(true)),
    snapshot: () => undefined
  }
}

/** Die Wächter laufen im Hintergrund: Ihre Wirkung zeigt sich erst nach ein paar Runden. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5))
const asked = (): boolean => editing.asking !== undefined
/** Wartet auf die Rückfrage und antwortet. */
async function answer(id: string): Promise<void> {
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  editing.asking!.resolve(id)
  await settle()
}

describe('Wächter für ungespeicherte Dateien: andere Datei', () => {
  beforeEach(async () => {
    await store.showFile('a.txt')
  })

  it('ohne Änderungen öffnet die Datei, ohne zu fragen', async () => {
    editing.register('p1', dirty('a.txt', false))
    await store.showFile('b.txt')
    expect(asked()).toBe(false)
    expect(mainView.activeFile).toBe('b.txt')
  })

  it('mit Änderungen fragt es nicht: Die andere Datei bekommt ein neues Feld, die geänderte bleibt in ihrem (terminal/35)', async () => {
    const guard = dirty('a.txt')
    editing.register('p1', guard)
    await store.showFile('b.txt')
    await settle()
    expect(asked()).toBe(false)
    expect(mainView.activeFile).toBe('b.txt')
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.txt' })
    expect(guard.save).not.toHaveBeenCalled()
  })

  it('dieselbe Datei erneut zu zeigen, fragt nie', async () => {
    editing.register('p1', dirty('a.txt'))
    await store.showFile('a.txt')
    expect(asked()).toBe(false)
    expect(mainView.activeFile).toBe('a.txt')
  })
})

describe('Wächter für ungespeicherte Dateien: Session-Wechsel', () => {
  beforeEach(async () => {
    await store.showFile('a.txt')
    editing.register('p1', dirty('a.txt'))
  })

  it('eine Session zu öffnen fragt nicht: Sie bekommt ein neues Feld, die Datei bleibt (terminal/35)', async () => {
    await store.open('s')
    await settle()
    expect(asked()).toBe(false)
    expect(mainView.activeTerminal).toBe('s')
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.txt' })
  })

  /** Es fragte nichts, und die geänderte Datei steht noch in ihrem Feld. */
  async function fileStays(): Promise<void> {
    await settle()
    expect(asked()).toBe(false)
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.txt' })
  }

  it('der Wechsel in der Leiste zu einem Terminal fragt nicht (terminal/35)', async () => {
    await store.switchSession(running('s'))
    expect(mainView.activeTerminal).toBe('s')
    await fileStays()
  })

  it('die Leseansicht fragt nicht (terminal/35)', async () => {
    await store.openSession(ended('h'))
    expect(mainView.activeReading).toBe('h')
    await fileStays()
  })

  it('der Wechsel in der Leiste zu einer Leseansicht fragt nicht (terminal/35)', async () => {
    await store.switchSession(ended('g'))
    expect(mainView.activeReading).toBe('g')
    expect(mainView.panes).toHaveLength(2)
    await fileStays()
  })

  it('ohne Änderungen fragt der Wechsel nie', async () => {
    editing.register('p1', dirty('a.txt', false))
    await store.open('s')
    expect(asked()).toBe(false)
    expect(mainView.activeTerminal).toBe('s')
  })
})

/** Die Datei im Feld `p2`, falls es eins gibt. */
const besidePath = (): string | undefined => {
  const content = mainView.contentOf('p2')
  return content?.kind === 'file' ? content.path : undefined
}

describe('Wächter für ungespeicherte Dateien: Feld schließen und Neue Session', () => {
  beforeEach(async () => {
    await store.showFile('c.txt')
    showFileBeside('d.txt')
    editing.register('p2', dirty('d.txt'))
  })

  it('das Schließen der Hälfte fragt, „Abbrechen“ lässt beide offen', async () => {
    expect(besidePath()).toBe('d.txt')
    const closed = store.closePane('p2')
    await answer('cancel')
    await closed
    expect(besidePath()).toBe('d.txt')
  })

  it('„Verwerfen“ schließt die Hälfte', async () => {
    const closed = store.closePane('p2')
    await answer('discard')
    await closed
    expect(besidePath()).toBeUndefined()
    expect(mainView.activeFile).toBe('c.txt')
  })

  it('das Schließen der anderen Hälfte fragt nicht nach der ungespeicherten', async () => {
    const closed = store.closePane('p1')
    await closed
    await settle()
    expect(asked()).toBe(false)
  })

  it('„Neue Session“ verlässt kein Feld: Sie startet ohne Rückfrage im neuen Feld, die Datei bleibt (terminal/35)', async () => {
    await newSessions.startNewSession()
    expect(asked()).toBe(false)
    expect(api.newSession.start).toHaveBeenCalledOnce()
    expect(besidePath()).toBe('d.txt')
    expect(mainView.activeTerminal).toBe('neu')
  })

  it('der Dialog „Neue Session“ lässt die Anordnung stehen, auch der Start fragt nicht (terminal/35)', async () => {
    newSessions.openDialog()
    expect(dialogs.dialogOpen).toBe(true)
    newSessions.submitDialog({ prompt: 'los' } as never)
    await settle()
    expect(asked()).toBe(false)
    expect(api.newSession.start).toHaveBeenCalledOnce()
    expect(besidePath()).toBe('d.txt')
  })

  it('will Claude Code eine Bestätigung, geht der Start ins Vollbild, ohne zu fragen: Die Anordnung mit der geänderten Datei bleibt hinter dem Raster', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: { kind: 'workspace-trust', message: 'vertrauen?' } })
    await newSessions.startNewSession()
    await settle()
    expect(asked()).toBe(false)
    expect(mainView.view.kind).toBe('starting')
    // Das neue, leere Feld für den Start geht wieder; die Datei bleibt mit ihren Änderungen.
    expect(mainView.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'c.txt' }, { kind: 'file', path: 'd.txt' }])
  })

  it('ohne Änderungen fragt keiner dieser Wege', async () => {
    editing.register('p2', dirty('d.txt', false))
    await store.closePane('p2')
    await newSessions.startNewSession()
    expect(asked()).toBe(false)
    expect(api.newSession.start).toHaveBeenCalledOnce()
  })
})
