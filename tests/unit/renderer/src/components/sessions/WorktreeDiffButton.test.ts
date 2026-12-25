import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import FilePreviewBar from '@src/renderer/src/components/preview/FilePreviewBar.vue'
import TicketCopyPreview from '@src/renderer/src/components/preview/TicketCopyPreview.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorktreeFilesStore } from '@src/renderer/src/stores/worktree-files'
import type { WorktreeDiffTarget } from '@src/shared/git/worktree-diff'
import { mountWithApp } from '@tests/unit/mount'

// „Diff“ in der Vorschau einer Datei, die aus einer Liste der Ansicht kam (worktree-management/30, Q53).

const WORKTREE = '/repo.worktrees/a'

function setup() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return { pinia, files: useWorktreeFilesStore(), view: useViewStore() }
}

describe('„Diff“ in der Vorschau', () => {
  it('steht bei einer Datei aus der Liste und öffnet ihren Diff darüber; ✕ führt zur Vorschau zurück', async () => {
    const { pinia, files, view } = setup()
    const diff: WorktreeDiffTarget = { worktree: null, comparison: { kind: 'uncommitted' }, path: 'src/a.ts' }
    await files.openFile({ kind: 'preview', entry: 'src/a.ts' }, diff)
    const bar = (path: string) =>
      mountWithApp(FilePreviewBar, {
        pinia,
        props: {
          path,
          pane: view.activePane!,
          name: 'a.ts',
          label: 'a.ts',
          pathLabel: path,
          dirty: false,
          markdown: false,
          saving: false,
          editable: true,
          modeSwitch: false,
          split: false,
          active: true,
          showSource: false
        }
      }).wrapper
    expect(bar('src/b.ts').find('.diff-of-file').exists()).toBe(false)
    const button = bar('src/a.ts').get('.diff-of-file')
    expect([button.text(), button.attributes('aria-label')]).toEqual(['Diff', 'Diff von src/a.ts'])
    await button.trigger('click')
    await flushPromises()
    expect(view.active?.content).toEqual({ kind: 'worktreeDiff', target: diff })
    useViewOpenStore().closeOverlay(view.activePane!)
    await flushPromises()
    expect(view.activeFile).toBe('src/a.ts')
  })

  it('steht auch bei Programmcode eines Worktrees neben dem Ordner, nicht bei der Kopie eines Tickets', async () => {
    const { pinia, files, view } = setup()
    const diff: WorktreeDiffTarget = { worktree: WORKTREE, comparison: { kind: 'branch' }, path: 'a.ts' }
    await files.openFile({ kind: 'worktree', worktree: WORKTREE, file: 'a.ts' }, diff)
    const preview = (worktreeFile: boolean) =>
      mountWithApp(TicketCopyPreview, {
        pinia,
        props: { path: 'a.ts', worktree: WORKTREE, pane: view.activePane!, worktreeFile }
      }).wrapper
    expect(preview(true).get('.diff-of-file').attributes('aria-label')).toBe('Diff von a.ts')
    expect(preview(false).find('.diff-of-file').exists()).toBe(false)
  })
})
