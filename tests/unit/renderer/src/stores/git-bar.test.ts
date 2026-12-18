import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { useDocumentFocusStore } from '@src/renderer/src/stores/document-focus'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useGitBarStore } from '@src/renderer/src/stores/git-bar'
import { useGitHistoryStore } from '@src/renderer/src/stores/git-history'
import { useGitWorkingStore } from '@src/renderer/src/stores/git-working'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const FOLDER = '/projekte/demo'
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { name: 'demo', path: FOLDER }
})
afterEach(() => vi.useRealTimers())

describe('Rahmen der Git-Leiste (git/06)', () => {
  it('teilt die rechte Breite und stellt beim Schließen die zuvor offene Ansicht wieder her', () => {
    const drawer = useDrawerStore()
    const sidebar = useSidebarStore()
    const bar = useGitBarStore()
    drawer.revealRight()
    sidebar.right.save(360)
    bar.toggle()
    expect(drawer.rightContent).toBe('git')
    expect(drawer.rightExpanded).toBe(true)
    expect(sidebar.right.width).toBe(360)
    bar.close()
    expect(drawer.rightContent).toBe('standard')
    expect(drawer.rightExpanded).toBe(true)
    expect(sidebar.right.width).toBe(360)
  })
  it('Entriegeln durch Andocken und Schließen der rechten Schublade beendet die Git-Ansicht', () => {
    const drawer = useDrawerStore()
    const bar = useGitBarStore()
    bar.toggle()
    drawer.revealRight()
    expect(bar.open).toBe(false)
    drawer.toggleRight()
    drawer.narrow = true
    bar.toggle()
    expect(drawer.rightDrawerVisible).toBe(true)
    drawer.closeRightDrawer()
    expect(bar.open).toBe(false)
    drawer.toggleRight()
    expect(drawer.rightContent).toBe('standard')
  })
  it('klappt Abschnitte je Ordner zu und auf', () => {
    const bar = useGitBarStore()
    bar.toggleSection('changes')
    expect(bar.collapsed).toEqual(['changes'])
    bar.toggleSection('changes')
    expect(bar.collapsed).toEqual([])
  })

  it('ohne Umgebung merkt sie nichts', () => {
    useEnvironmentStore().environment = null
    useGitBarStore().toggle()
    expect(api.settings.set).not.toHaveBeenCalled()
  })
})

describe('Verlauf und Änderungen der Git-Leiste (git/06)', () => {
  it('„Ältere laden“ fragt eine Seite mehr; ein Fehler wird zum Grund', async () => {
    api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: true }))
    const history = useGitHistoryStore()
    await history.loadMore()
    expect(api.gitBar.history).toHaveBeenLastCalledWith({ count: 200 })
    expect(history.read).toEqual({ kind: 'read', history: { ok: true, line: [], more: true } })
    api.answer(contract.gitBar.history, () => ({ ok: false, reason: 'git' }))
    await history.load()
    expect(history.read).toEqual({ kind: 'failed', reason: 'git' })
    history.clear()
    expect(history.count).toBe(100)
  })

  it('„+n“ merkt sich gekippte Merges bis zum Wechsel der Ansicht; ein zweiter Klick schließt die Details', async () => {
    api.answer(contract.gitBar.commit, () => ({ ok: false, reason: 'git' }))
    const history = useGitHistoryStore()
    history.toggleMerge('a')
    expect([...history.flipped]).toEqual(['a'])
    history.toggleMerge('a')
    history.toggleMerge('b')
    history.resetMerges()
    expect(history.flipped.size).toBe(0)
    const hash = 'c'.repeat(40)
    await history.toggleCommit(hash)
    expect(history.selected).toEqual({ hash, read: { kind: 'failed', reason: 'git' } })
    await history.toggleCommit(hash)
    expect(history.selected).toBeUndefined()
  })

  it('ein Abbruch beim Lesen der Änderungen wird „git“', async () => {
    api.gitBar.workingState.mockRejectedValueOnce(new Error('weg'))
    const working = useGitWorkingStore()
    await working.load()
    expect(working.read).toEqual({ kind: 'failed', reason: 'git' })
    working.clear()
    expect(working.read).toEqual({ kind: 'reading' })
  })
})

it('Übernimmt Git beim Größenwechsel und gibt nach erfolgreicher Navigation den Arbeitsbereich frei', async () => {
  const drawer = useDrawerStore()
  const bar = useGitBarStore()
  drawer.narrow = true
  bar.toggle()
  expect(drawer.rightDrawerVisible).toBe(true)
  drawer.narrow = false
  drawer.closeRightDrawer()
  expect(bar.open).toBe(true)
  expect(drawer.rightExpanded).toBe(true)
  drawer.narrow = true
  await bar.showInWorkspace({ kind: 'gitRemoteBranches' })
  expect(drawer.rightDrawerVisible).toBe(false)
  expect(drawer.focusWorkspace).toBe(true)
  expect(bar.open).toBe(false)
})

it('im Dokumentfokus sperrt die ausgeblendete Git-Ansicht nach dem Verkleinern nicht den Arbeitsbereich', async () => {
  const drawer = useDrawerStore()
  const focus = useDocumentFocusStore()
  useGitBarStore().toggle()
  const view = useViewStore()
  await view.showOverlay({ kind: 'gitRemoteBranches' })
  expect(view.activePane).toBeDefined()
  focus.enter(view.activePane!)
  expect(focus.active).toBe(true)
  drawer.narrow = true
  expect(drawer.rightExpanded).toBe(false)
  expect(drawer.rightDrawerVisible).toBe(false)
  focus.exit(false)
  expect(drawer.rightDrawerVisible).toBe(true)
})

it('zeigt beim Andocken nach dem Schließen von Git im Studio das gewählte Terminal', async () => {
  const drawer = useDrawerStore()
  const notes = useStudioNotesStore()
  useSidebarStore().windowWidth = 1030
  useSidebarStore().setCollapsed(true)
  await useViewStore().navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])
  notes.sidebarTab = 'notes'
  useGitBarStore().toggle()
  drawer.toggleRight()
  expect(drawer.rightExpanded).toBe(false)
  const shell = useShellsStore().create()
  useRightSidebarStore().showShell(shell)
  expect(notes.inSidebar).toBe(true)
  expect(notes.sidebarTab).toBe('chat')
  expect(drawer.rightContent).toBe('standard')
  expect(useRightSidebarStore().shellId).toBe(shell)
})
