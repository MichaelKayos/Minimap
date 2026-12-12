import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import { session } from '../../../builders'
import type { NewSessionRequest } from '@src/shared/new-session'
import { single, split, type Content } from '@src/renderer/src/frame/layout'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'

const file = (path: string): Content => ({ kind: 'file', path })
const two = (right?: Content) => ({
  ...split(single('p1', file('eins')), 'p1', 'right', 'p2', right),
  fixed: true as const
})
const worktree: NewSessionRequest = {
  folder: '',
  name: 'Neu',
  prompt: '',
  worktree: { kind: 'new', base: 'main', short: '7f3a', prepares: true }
}

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Feste Arbeitsanordnung füllen', () => {
  it('behält beim Abbruch der Platzauswahl das Terminal in der Schublade und holt es nach Bestätigung zurück', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const [first, second] = view.panes
    const drawer = useDrawerStore()
    drawer.narrow = true
    const sidebar = useRightSidebarStore()
    const shell = useShellsStore().create()
    sidebar.showShell(shell)
    expect(drawer.rightDrawerVisible).toBe(true)

    const dialogs = useDialogsStore()
    const cancelled = sidebar.toWorkspace()
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    dialogs.answerCapacity()
    await expect(cancelled).resolves.toBe(false)
    expect(sidebar.shellId).toBe(shell)
    expect(drawer.rightDrawerVisible).toBe(true)
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), file('zwei')])

    const accepted = sidebar.toWorkspace()
    dialogs.answerCapacity({ mode: 'replace', pane: second!.id })
    await expect(accepted).resolves.toBe(true)
    expect(sidebar.shellId).toBeUndefined()
    expect(drawer.rightDrawerVisible).toBe(false)
    expect(view.layout?.fixed).toBe(true)
    expect(view.contentOf(first!.id)).toEqual(file('eins'))
    expect(view.contentOf(second!.id)).toEqual({ kind: 'shell', shell })
  })

  it('füllt beim Ziehen aus der rechten Schublade genau den gewählten Platz', async () => {
    const view = useViewStore()
    const row = split(single('p1', file('eins')), 'p1', 'right', 'p2')
    await view.switchWorkspace({ ...split(row, 'p2', 'bottom', 'p3'), fixed: true })
    const [, empty, target] = view.panes
    const drawer = useDrawerStore()
    drawer.narrow = true
    const sidebar = useRightSidebarStore()
    const shell = useShellsStore().create()
    sidebar.showShell(shell)

    const drag = useDragStore()
    drag.dragging = 'from-sidebar'
    expect(drag.centerShown).toBe(true)
    expect(drag.zonesShown).toBe(false)
    drag.dropInto(target!.id, { shellId: shell })
    await flushPromises()
    expect(view.contentOf(empty!.id)).toBeUndefined()
    expect(view.contentOf(target!.id)).toEqual({ kind: 'shell', shell })
    expect(sidebar.shellId).toBeUndefined()
    expect(drawer.rightDrawerVisible).toBe(false)
  })

  it('füllt einen freien Platz per Drop, Randzonen bleiben aus', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two())
    const drag = useDragStore()
    drag.dragging = 'file'
    expect(drag.zonesShown).toBe(false)
    drag.dropInto(view.activePane!, { path: 'zwei' })
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), file('zwei')])
  })

  it('fragt vor einem neuen Terminal in voller Anordnung und startet bei Abbruch nichts', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const before = view.layout
    const shells = useShellsStore()
    const dialogs = useDialogsStore()
    shells.openNew()
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    expect(shells.shells).toEqual([])
    dialogs.answerCapacity()
    await flushPromises()
    expect(view.layout).toBe(before)
    expect(shells.shells).toEqual([])
  })

  it('ersetzt nur den gewählten Platz oder erweitert erst nach ausdrücklicher Wahl', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const first = view.panes[0]!.id
    const shells = useShellsStore()
    const dialogs = useDialogsStore()
    shells.openNew()
    dialogs.answerCapacity({ mode: 'replace', pane: first })
    await flushPromises()
    expect(view.layout?.fixed).toBe(true)
    expect(view.contentOf(first)).toEqual({ kind: 'shell', shell: '1' })
    expect(view.panes[1]?.content).toEqual(file('zwei'))
    shells.openNew()
    dialogs.answerCapacity({ mode: 'expand' })
    await flushPromises()
    expect(view.layout?.fixed).toBeUndefined()
    expect(view.panes).toHaveLength(3)
    expect(shells.shells).toHaveLength(2)
  })

  it('prüft beide benötigten Plätze beim Start neben einem Detail', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two())
    await view.showDetail(file('detail'))
    const dialogs = useDialogsStore()
    const started = useNewSessionStore().startAt({ pane: view.activePane!, edge: 'right' })
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    expect(api.newSession.start).not.toHaveBeenCalled()
    dialogs.answerCapacity()
    await started
    expect(view.detail?.content).toEqual(file('detail'))
    expect(view.arrangementPanes).toHaveLength(2)
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('lässt einen verspäteten Start im Hintergrund, wenn inzwischen die Ansicht gewechselt wurde', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two())
    let finish!: () => void
    api.newSession.start.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ ok: true, sessionId: sid('neu') })
      })
    )
    const pending = useNewSessionStore().startInPane(view.activePane!)
    await view.switchWorkspace(two())
    finish()
    await pending
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), undefined])
    expect(useTerminalsStore().openIds).toEqual(['neu'])
  })

  it('füllt nach der Vertrauensfrage den gewählten Platz und behält den anderen frei', async () => {
    const api = fakeApi()
    const view = useViewStore()
    const terminals = useTerminalsStore()
    const newSessions = useNewSessionStore()
    await view.switchWorkspace({ ...split(single('p1'), 'p1', 'right', 'p2'), active: 'p1', fixed: true })
    const first = view.activePane
    const second = view.panes[1]!.id
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'workspace-trust', message: 'Ordner vertrauen?' }
    })
    await newSessions.startInPane(second)
    expect(view.newSessionShown).toBe(true)
    expect(terminals.newSession?.inTerminal).toBe(true)
    expect(terminals.newSession?.placement?.pane).toBe(second)
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    newSessions.startInTerminal({ cols: 80, rows: 24 })
    await vi.waitFor(() => expect(view.activePane).toBe(second))
    expect(view.contentOf(first)).toBeUndefined()
    expect(view.contentOf(second)).toEqual({ kind: 'session', id: 'neu', reading: false })
    expect(useDialogsStore().open).toBeUndefined()
  })
})

describe('Start mit neuem Worktree im festen Workspace', () => {
  it('bewahrt den gespeicherten Verweis des freien Platzes bei gescheitertem Start', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace({
      root: { kind: 'pane', id: 'p1', unresolved: file('vorher.md') },
      active: 'p1',
      fixed: true
    })
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: { kind: 'cli-failed', message: 'kaputt' } })
    await useNewSessionStore().startNewSession(worktree)
    expect(view.parked?.root).toMatchObject({ unresolved: file('vorher.md') })
  })

  it('legt bei Abbruch der Platzauswahl keinen Worktree an', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const original = view.layout
    const pending = useNewSessionStore().startNewSession(worktree)
    const dialogs = useDialogsStore()
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    dialogs.answerCapacity()
    await pending
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(view.layout).toBe(original)
  })

  it('Schnellstart in neuem Worktree (worktree-management/21) fragt erst nach dem Platz; Abbruch startet nichts', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const prepare = vi.fn(async () => ({ request: worktree }))
    const pending = useNewSessionStore().startPrepared(prepare)
    expect(useDialogsStore().open?.kind).toBe('workspace-capacity')
    useDialogsStore().answerCapacity()
    await pending
    expect(prepare).not.toHaveBeenCalled()
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('„Erneut versuchen“ nach gescheitertem Schnellstart im Worktree behält den Platz und fragt nicht noch einmal', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const second = view.panes[1]!.id
    const dialogs = useDialogsStore()
    const prepare = vi
      .fn<() => Promise<{ request: NewSessionRequest } | { failure: { kind: 'invalid-input'; message: string } }>>()
      .mockResolvedValueOnce({ failure: { kind: 'invalid-input', message: 'kein Worktree' } })
      .mockResolvedValueOnce({ request: worktree })
    api.newSession.start.mockResolvedValueOnce({ ok: false, failure: { kind: 'cli-failed', message: 'kaputt' } })
    const newSessions = useNewSessionStore()
    const pending = newSessions.startPrepared(prepare)
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    dialogs.answerCapacity({ mode: 'replace', pane: second })
    await pending
    expect(useTerminalsStore().newSession?.placement?.pane).toBe(second)
    const retried = newSessions.retryNewSession()
    expect(dialogs.open).toBeUndefined()
    await retried
    expect(prepare).toHaveBeenCalledTimes(2)
    expect(api.newSession.start).toHaveBeenCalledTimes(1)
    expect(useTerminalsStore().newSession?.placement?.pane).toBe(second)
  })

  it('fragt vor einem neuen Worktree und erhält den Entwurf bei Abbruch der Ersetzung', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const original = view.layout
    const first = view.panes[0]!.id
    const editing = useEditingStore()
    const save = vi.fn(() => Promise.resolve(true))
    editing.register(first, {
      path: 'eins',
      name: 'eins',
      isDirty: () => true,
      canAutoSave: () => false,
      save,
      autoSave: save,
      snapshot: () => undefined
    })
    const dialogs = useDialogsStore()
    const pending = useNewSessionStore().startNewSession(worktree)
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    expect(api.newSession.start).not.toHaveBeenCalled()
    dialogs.answerCapacity({ mode: 'replace', pane: first })
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    editing.asking!.resolve('cancel')
    await pending
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
    expect(view.layout).toBe(original)
  })

  it('übernimmt einen bestätigten Platz nach der Vorbereitung im Vollbild', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const first = view.panes[0]!.id
    const newSessions = useNewSessionStore()
    const dialogs = useDialogsStore()
    api.newSession.start.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'preparation-failed', message: 'kaputt' },
      worktree: '/repo.worktrees/session-7f3a'
    })
    const pending = newSessions.startNewSession(worktree)
    expect(api.newSession.start).not.toHaveBeenCalled()
    dialogs.answerCapacity({ mode: 'replace', pane: first })
    await pending
    expect(view.view.kind).toBe('starting')
    expect(view.parked?.fixed).toBe(true)
    expect(api.newSession.start).toHaveBeenCalledOnce()
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await newSessions.startAnyway()
    expect(view.activePane).toBe(first)
    expect(view.panes.map(({ content }) => content)).toEqual([
      { kind: 'session', id: 'neu', reading: false },
      file('zwei')
    ])
    expect(dialogs.open).toBeUndefined()
  })

  it('stellt einen verspäteten Start im anderen Workspace nur im Hintergrund bereit', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two())
    let finish!: () => void
    api.newSession.start.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ ok: true, sessionId: sid('neu') })
      })
    )
    const pending = useNewSessionStore().startNewSession(worktree)
    await vi.waitFor(() => expect(view.view.kind).toBe('starting'))
    await view.navigate({ type: 'park' })
    await view.switchWorkspace(two())
    finish()
    await pending
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), undefined])
    expect(useTerminalsStore().openIds).toEqual(['neu'])
  })

  it('öffnet keine weitere Platzfrage, wenn der reservierte Platz inzwischen belegt ist', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two())
    const reserved = view.activePane!
    let finish!: () => void
    api.newSession.start.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ ok: true, sessionId: sid('neu') })
      })
    )
    const pending = useNewSessionStore().startNewSession(worktree)
    await vi.waitFor(() => expect(view.view.kind).toBe('starting'))
    await view.navigate({ type: 'replace', pane: reserved, content: file('zwei') })
    finish()
    await pending
    expect(useDialogsStore().open).toBeUndefined()
    expect(view.view.kind).toBe('open')
    expect(view.contentOf(reserved)).toEqual(file('zwei'))
    expect(useTerminalsStore().openIds).toEqual(['neu'])
  })
})

describe('Bestehende Sessions im festen Workspace', () => {
  it('hängt eine Session erst nach der bestätigten Platzwahl an', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const first = view.panes[0]!.id
    const terminals = useTerminalsStore()
    const dialogs = useDialogsStore()
    terminals.syncWithSessions([session({ id: 'vorhanden', location: 'app' })])
    terminals.openSessionAt({ pane: view.activePane!, edge: 'right' }, sid('vorhanden'))
    expect(terminals.openIds).toEqual([])
    dialogs.answerCapacity()
    await flushPromises()
    expect(terminals.openIds).toEqual([])
    terminals.openSessionAt({ pane: view.activePane!, edge: 'right' }, sid('vorhanden'))
    dialogs.answerCapacity({ mode: 'replace', pane: first })
    await flushPromises()
    expect(terminals.openIds).toEqual(['vorhanden'])
    expect(view.activePane).toBe(first)
  })

  it('hängt nichts an, wenn das gewählte Feld inzwischen fehlt', async () => {
    await useViewStore().switchWorkspace(two())
    const terminals = useTerminalsStore()
    terminals.syncWithSessions([session({ id: 'vorhanden', location: 'app' })])
    terminals.openSessionInto('p999', sid('vorhanden'))
    expect(terminals.openIds).toEqual([])
  })
})

describe('Verschwundene Leseansicht im Workspace (app-rahmen/59)', () => {
  const reading: Content = { kind: 'session', id: sid('review'), reading: true }

  async function afterDisappearance(durable: boolean) {
    const view = useViewStore()
    const terminals = useTerminalsStore()
    terminals.syncWithSessions([session({ id: 'review', location: 'nowhere' })])
    const layout = split(single('p1', file('eins')), 'p1', 'right', 'p2', reading)
    await view.switchWorkspace(durable ? { ...layout, durable: true } : layout)
    const pane = view.activePane!
    expect(view.activeReading).toBe(sid('review'))

    terminals.syncWithSessions([])
    await flushPromises()
    return { view, pane }
  }

  it('behält den Verweis und lässt denselben freien Platz erneut füllen', async () => {
    const { view, pane } = await afterDisappearance(true)
    expect(view.panes).toHaveLength(2)
    expect(view.panes[1]).toEqual({ kind: 'pane', id: pane, unresolved: reading })
    expect(view.activeReading).toBeUndefined()
    expect(fakeApi().terminal.attach).not.toHaveBeenCalled()

    await view.fillPane(pane, file('review.md'))
    expect(view.panes[1]).toEqual({ kind: 'pane', id: pane, content: file('review.md') })
  })

  it('schließt das bisherige Feld in der freien unbenannten Anordnung', async () => {
    const { view } = await afterDisappearance(false)
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins')])
  })
})
