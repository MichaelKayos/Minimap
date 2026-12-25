import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { Session } from '@src/shared/session'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { session as buildSession } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

const running = (id: string): Session => buildSession({ id, location: 'background', title: `Titel ${id}` })
const ended = (id: string): Session => ({ ...running(id), location: 'nowhere' })

let sessionPanes: ReturnType<typeof useSessionPanesStore>
let dialogs: ReturnType<typeof useDialogsStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let mainView: ReturnType<typeof useViewStore>
let mainViewTabs: ReturnType<typeof useViewTabsStore>
let mainViewOpen: ReturnType<typeof useViewOpenStore>
let mainViewPanes: ReturnType<typeof useViewPanesStore>
let newSessions: ReturnType<typeof useNewSessionStore>
let editing: ReturnType<typeof useEditingStore>

/** „Daneben öffnen“ wie aus dem Menü einer Datei. */
function showFileBeside(path: string): void {
  entryMenu.follow()
  entryMenu.showEntryMenu(path, undefined, true)
  ;(api.explorer.onBesideChosen.mock.calls.at(-1)![0] as (chosen: { path: string; edge: 'right' | 'bottom' }) => void)({
    path,
    edge: 'right'
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
  setActivePinia(createPinia())
  sessionPanes = useSessionPanesStore()
  dialogs = useDialogsStore()
  entryMenu = useEntryMenuStore()
  mainView = useViewStore()
  mainViewTabs = useViewTabsStore()
  mainViewOpen = useViewOpenStore()
  mainViewPanes = useViewPanesStore()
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
  // Im Workspace-Tab (app-rahmen/92); den losen Tab prüft der Block darunter.
  beforeEach(async () => {
    await mainViewTabs.showWorkspace()
    await mainViewOpen.showFile('a.txt')
  })

  it('ohne Änderungen öffnet die Datei, ohne zu fragen', async () => {
    editing.register('p1', dirty('a.txt', false))
    await mainViewOpen.showFile('b.txt')
    expect(asked()).toBe(false)
    expect(mainView.activeFile).toBe('b.txt')
  })

  it('mit Änderungen fragt es nicht: Die andere Datei bekommt ein neues Feld, die geänderte bleibt in ihrem (terminal/35)', async () => {
    const guard = dirty('a.txt')
    editing.register('p1', guard)
    await mainViewOpen.showFile('b.txt')
    await settle()
    expect(asked()).toBe(false)
    expect(mainView.activeFile).toBe('b.txt')
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.txt' })
    expect(guard.save).not.toHaveBeenCalled()
  })

  it('dieselbe Datei erneut zu zeigen, fragt nie', async () => {
    editing.register('p1', dirty('a.txt'))
    await mainViewOpen.showFile('a.txt')
    expect(asked()).toBe(false)
    expect(mainView.activeFile).toBe('a.txt')
  })
})

describe('Wächter für ungespeicherte Dateien im losen Tab (app-rahmen/92, Entscheidung 22)', () => {
  it('eine andere Datei ersetzt die geänderte: Das fragt, „Abbrechen“ lässt sie stehen', async () => {
    await mainViewOpen.showFile('a.txt')
    editing.register('p1', dirty('a.txt'))
    const shown = mainViewOpen.showFile('b.txt')
    await answer('cancel')
    await shown
    expect(mainViewTabs.frontTab?.kind).toBe('loose')
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.txt' })
  })
})

describe('Wächter für ungespeicherte Dateien: Session-Wechsel', () => {
  beforeEach(async () => {
    await mainViewTabs.showWorkspace()
    await mainViewOpen.showFile('a.txt')
    editing.register('p1', dirty('a.txt'))
  })

  it('eine Session zu öffnen fragt nicht: Sie bekommt ein neues Feld, die Datei bleibt (terminal/35)', async () => {
    await sessionPanes.open(sid('s'))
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
    await sessionPanes.switchSession(running('s'))
    expect(mainView.activeTerminal).toBe('s')
    await fileStays()
  })

  it('die Leseansicht fragt nicht (terminal/35)', async () => {
    await sessionPanes.openSession(ended('h'))
    expect(mainView.activeReading).toBe('h')
    await fileStays()
  })

  it('der Wechsel in der Leiste zu einer Leseansicht fragt nicht (terminal/35)', async () => {
    await sessionPanes.switchSession(ended('g'))
    expect(mainView.activeReading).toBe('g')
    expect(mainView.panes).toHaveLength(2)
    await fileStays()
  })

  it('ohne Änderungen fragt der Wechsel nie', async () => {
    editing.register('p1', dirty('a.txt', false))
    await sessionPanes.open(sid('s'))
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
    await mainViewOpen.showFile('c.txt')
    showFileBeside('d.txt')
    editing.register('p2', dirty('d.txt'))
  })

  it('das Schließen der Hälfte fragt, „Abbrechen“ lässt beide offen', async () => {
    expect(besidePath()).toBe('d.txt')
    const closed = mainViewPanes.closePane('p2')
    await answer('cancel')
    await closed
    expect(besidePath()).toBe('d.txt')
  })

  it('„Verwerfen“ schließt die Hälfte', async () => {
    const closed = mainViewPanes.closePane('p2')
    await answer('discard')
    await closed
    expect(besidePath()).toBeUndefined()
    expect(mainView.activeFile).toBe('c.txt')
  })

  it('das Schließen der anderen Hälfte fragt nicht nach der ungespeicherten', async () => {
    const closed = mainViewPanes.closePane('p1')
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
    expect(dialogs.open?.kind === 'new-session').toBe(true)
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
    expect(mainViewPanes.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'c.txt' },
      { kind: 'file', path: 'd.txt' }
    ])
  })

  it('ohne Änderungen fragt keiner dieser Wege', async () => {
    editing.register('p2', dirty('d.txt', false))
    await mainViewPanes.closePane('p2')
    await newSessions.startNewSession()
    expect(asked()).toBe(false)
    expect(api.newSession.start).toHaveBeenCalledOnce()
  })
})
