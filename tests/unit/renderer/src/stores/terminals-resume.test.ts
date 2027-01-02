import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { ResumeSessionResult, Session } from '@src/shared/session'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { session as buildSession } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

let api: FakeApi
let store: ReturnType<typeof useTerminalsStore>
let sessionPanes: ReturnType<typeof useSessionPanesStore>
let mainView: ReturnType<typeof useViewStore>

const session = (location: Session['location']): Session => buildSession({ id: 'a', location, title: 'Titel a' })

beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  sessionPanes = useSessionPanesStore()
  mainView = useViewStore()
})

describe('Fortsetzen aus der Leseansicht', () => {
  it('hängt das Terminal erst an, wenn das Fortsetzen entschieden ist, und dann gleich im Feld', async () => {
    let answer: (result: ResumeSessionResult) => void = () => {}
    api.sessions.resume.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await sessionPanes.openSession(session('nowhere'))
    expect(mainView.activeReading).toBe('a')

    const resumed = store.resume(sid('a'))
    // Die Liste meldet sie schon im Hintergrund, bevor das Fortsetzen antwortet.
    store.syncWithSessions([session('background')])
    // Kein zweites, verstecktes Terminal neben der Leseansicht: Es baute sich sonst später neu auf.
    expect(store.openIds).toEqual([])
    expect(mainView.activeReading).toBe('a')

    answer({ outcome: 'resumed' })
    await resumed
    await vi.waitFor(() => expect(mainView.activeTerminal).toBe('a'))
    expect(store.openIds).toEqual(['a'])
    expect(store.attempts.get(sid('a')) ?? 0).toBe(0)
  })

  it('scheitert das Fortsetzen, entsteht auch danach kein Terminal aus der Liste', async () => {
    let answer: (result: ResumeSessionResult) => void = () => {}
    api.sessions.resume.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await sessionPanes.openSession(session('nowhere'))
    const resumed = store.resume(sid('a'))
    store.syncWithSessions([session('background')])
    answer({ outcome: 'failed', failure: { kind: 'gone', message: 'weg' } })
    await resumed
    expect(store.openIds).toEqual([])
    expect(mainView.activeReading).toBe('a')
  })
})

describe('Fortsetzen einer nativen Session', () => {
  const chat = { kind: 'session' as const, id: sid('n'), reading: true }
  const failed = 'Die Session konnte nicht fortgesetzt werden. Prüfe dein Konto und den Arbeitsordner.'

  beforeEach(() => {
    store.syncWithSessions([buildSession({ id: 'n', kind: 'native', location: 'nowhere' })])
    api.native.resume.mockResolvedValue({ value: {} } as never)
  })

  it('ohne Feld entsteht eine Leseansicht, kein Terminal', async () => {
    await store.resume(sid('n'))
    expect(api.native.resume).toHaveBeenCalledWith(sid('n'))
    expect(api.sessions.resume).not.toHaveBeenCalled()
    expect(mainView.panes.map(({ content }) => content)).toEqual([chat])
    expect(store.openIds).toEqual([])
    expect(useNoticesStore().notice).toBeUndefined()
  })

  it('ein vorhandenes Feld wird aktiv, es entsteht kein zweites', async () => {
    await useViewTabsStore().showWorkspace()
    await useViewOpenStore().open(chat)
    const pane = mainView.activePane
    await useViewOpenStore().open({ kind: 'file', path: 'a.md' })
    expect(mainView.activePane).not.toBe(pane)
    const count = mainView.panes.length

    await store.resume(sid('n'))
    expect(mainView.activePane).toBe(pane)
    expect(mainView.panes).toHaveLength(count)
  })

  it('steht das Feld in einem Tab dahinter, kommt der Tab nach vorn und das Feld wird aktiv', async () => {
    const viewTabs = useViewTabsStore()
    await viewTabs.showWorkspace()
    await useViewOpenStore().open(chat)
    const pane = mainView.activePane
    const behind = viewTabs.frontTab!.id
    await viewTabs.newWorkspaceTab()
    expect(viewTabs.frontTab?.id).not.toBe(behind)

    await store.resume(sid('n'))
    expect(viewTabs.frontTab?.id).toBe(behind)
    expect(mainView.activePane).toBe(pane)
    expect(viewTabs.tabPanes.filter(({ content }) => content?.kind === 'session')).toHaveLength(1)
  })

  it('zeigt bei einem Speicherfehler den Hinweis zum Register', async () => {
    store.syncWithSessions([buildSession({ id: 'n', kind: 'native', location: 'nowhere', unclear: true })])
    api.native.resume.mockResolvedValue({ reason: 'storage', register: true })
    await store.resume(sid('n'))
    expect(useNoticesStore().notice?.text).toContain('session-register.json')
  })

  it('nennt der Hauptprozess einen Grund, erscheint der Hinweis, und die Leseansicht steht trotzdem da', async () => {
    api.native.resume.mockResolvedValue({ reason: 'missing' })
    await store.resume(sid('n'))
    expect(useNoticesStore().notice).toMatchObject({ text: failed })
    expect(mainView.activeReading).toBe('n')
  })
})
