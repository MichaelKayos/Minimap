import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import MovePaneDialog from '@src/renderer/src/components/frame/MovePaneDialog.vue'

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

describe('MovePaneDialog', () => {
  it('benennt Ziel-Felder für alle Inhaltsarten einschließlich gitDiff und gitRemoteBranches', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const view = useViewStore()
    const viewOpen = useViewOpenStore()
    const viewPanes = useViewPanesStore()
    const sessions = useSessionsStore()
    const shells = useShellsStore()

    sessions.sessions = [
      {
        id: 'sess-1' as never,
        title: 'Release prüfen',
        status: 'idle',
        updatedAt: 0,
        folder: '',
        worktree: null
      } as never
    ]
    shells.shells = [{ id: 'sh-1' as never, name: 'Build-Shell', status: 'running' } as never]

    await viewOpen.open({ kind: 'file', path: 'README.md' })
    const selfPane = view.panes[0]!.id
    viewPanes.splitAt({ pane: 'root', edge: 'right' }, { kind: 'file', path: 'docs/guide.md' })
    viewPanes.splitAt({ pane: 'root', edge: 'right' }, { kind: 'ticketCopy', worktree: 'wt1', path: '.scratch/a.md' })
    viewPanes.splitAt({ pane: 'root', edge: 'right' }, { kind: 'worktreeFile', worktree: 'wt1', path: 'src/app.ts' })
    viewPanes.splitAt(
      { pane: 'root', edge: 'right' },
      { kind: 'gitDiff', target: { kind: 'unstaged', path: 'src/index.ts', from: null } }
    )
    viewPanes.splitAt(
      { pane: 'root', edge: 'right' },
      { kind: 'worktreeDiff', target: { worktree: null, comparison: { kind: 'uncommitted' }, path: 'src/offen.ts' } }
    )
    viewPanes.splitAt({ pane: 'root', edge: 'right' }, { kind: 'gitRemoteBranches' })
    viewPanes.splitAt({ pane: 'root', edge: 'right' }, { kind: 'shell', shell: 'sh-1' as never })
    viewPanes.splitAt({ pane: 'root', edge: 'right' }, { kind: 'session', id: 'sess-1' as never, reading: false })
    viewPanes.splitAt({ pane: 'root', edge: 'right' }, undefined)

    const mounted = mountWithApp(MovePaneDialog, { pinia, props: { pane: selfPane } })
    unmount = () => mounted.wrapper.unmount()

    const labels = mounted.wrapper
      .findAll('select')[0]!
      .findAll('option')
      .map((opt) => opt.text())
    expect(labels).toContain('docs/guide.md')
    expect(labels).toContain('.scratch/a.md')
    expect(labels).toContain('src/app.ts')
    expect(labels).toContain('src/index.ts')
    expect(labels).toContain('src/offen.ts')
    expect(labels).toContain('Remote-Branches')
    expect(labels).toContain('Build-Shell')
    expect(labels).toContain('Release prüfen')
    expect(labels.some((text) => text.includes('10'))).toBe(true)
  })
})
