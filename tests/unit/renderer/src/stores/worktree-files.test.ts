import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorktreeFilesStore } from '@src/renderer/src/stores/worktree-files'
import type { WorktreeDiffTarget } from '@src/shared/git/worktree-diff'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const WORKTREE = '/repo.worktrees/a'
const diff: WorktreeDiffTarget = { worktree: WORKTREE, comparison: { kind: 'branch' }, path: 'a.ts' }
const inWorktree = { kind: 'worktreeFile', path: 'a.ts', worktree: WORKTREE } as const

let api: ReturnType<typeof createFakeApi>
beforeEach(() => {
  api = useFakeApi(createFakeApi())
  setActivePinia(createPinia())
})

describe('Dateien der Ansicht eines Worktrees (worktree-management/30)', () => {
  it('merkt zu einer Datei aus der Liste ihren Diff, bis sie kein Feld mehr zeigt', async () => {
    const store = useWorktreeFilesStore()
    await store.openFile({ kind: 'worktree', worktree: WORKTREE, file: 'a.ts' }, diff)
    expect(store.diffOf(inWorktree)).toEqual(diff)
    // Dieselbe Datei der Umgebung ist eine andere.
    expect(store.diffOf({ kind: 'file', path: 'a.ts' })).toBeUndefined()
    const view = useViewStore()
    const viewOpen = useViewOpenStore()
    await viewOpen.showOverlay({ kind: 'worktreeDiff', target: diff })
    expect(store.diffOf(inWorktree)).toEqual(diff)
    // Das ✕ des Overlays bringt die Datei im losen Tab zurück (app-rahmen/92).
    await view.navigate({ type: 'close-pane', pane: view.activePane! })
    expect(store.diffOf(inWorktree)).toEqual(diff)
    await view.navigate({ type: 'replace', pane: view.activePane!, content: { kind: 'file', path: 'b.ts' } })
    expect(store.diffOf(inWorktree)).toBeUndefined()
  })

  it('merkt nichts, wenn die Datei nicht aufgeht', async () => {
    const store = useWorktreeFilesStore()
    vi.spyOn(useViewOpenStore(), 'open').mockResolvedValue(false)
    await store.openFile({ kind: 'preview', entry: 'a.ts' }, diff)
    expect(store.diffOf({ kind: 'file', path: 'a.ts' })).toBeUndefined()
  })

  it('öffnet ein Dokument mit dem Programm des Systems und sagt, wenn es nicht ging', async () => {
    const store = useWorktreeFilesStore()
    const notice = vi.spyOn(useNoticesStore(), 'showNotice')
    api.git.openWorktreeFile.mockResolvedValue({ ok: true })
    await store.openFile({ kind: 'system', worktree: WORKTREE, file: 'a.md' }, diff)
    expect(api.git.openWorktreeFile).toHaveBeenCalledWith({ path: WORKTREE, file: 'a.md' })
    expect(notice).not.toHaveBeenCalled()
    api.git.openWorktreeFile.mockResolvedValue({ ok: false, reason: 'failed' })
    await store.openFile({ kind: 'system', worktree: WORKTREE, file: 'a.md' }, diff)
    await flushPromises()
    expect(notice).toHaveBeenCalledWith('Die Datei ließ sich nicht öffnen.')
  })
})
