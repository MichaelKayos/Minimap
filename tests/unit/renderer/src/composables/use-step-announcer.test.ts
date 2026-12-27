import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, reactive } from 'vue'
import { liveText } from '@src/renderer/src/composables/use-announcer'
import { useStepAnnouncer } from '@src/renderer/src/composables/use-step-announcer'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { defaultConfig } from '@src/shared/workflow/config'
import { snapshot, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

// Die Ansage des gewechselten Schritts in der Ansicht eines Worktrees (worktree-management/33): nur die
// Verdrahtung mit Stores und Live-Bereich; die Regel prüft `stepChange` in sessions/worktree-list.node.test.ts.

let mounted: { unmount(): void } | undefined
beforeEach(() => (liveText.value = ''))
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const PATH = '/repo.worktrees/board-04'

const worktree = (fields: Partial<WorktreeView> = {}): WorktreeView => ({
  path: PATH,
  branch: 'minimap/board-04',
  base: 'main',
  owner: { kind: 'none' },
  state: { kind: 'clean' },
  since: 1,
  ...fields
})
const merged = worktree({ state: { kind: 'merged' } })
const unprepared = worktree({ unprepared: true })

const columns = { inbox: 'E', clarify: 'K', ready: 'B', build: 'B', verify: 'N', closed: 'G' }

/** Die Ansicht von `path` (`null`: der Hauptordner; `undefined`: das ganze Raster) mit diesen Worktrees. */
async function view(worktrees: WorktreeView[], path: string | null | undefined = PATH) {
  const at = reactive<{ path: string | null | undefined; hidden: boolean }>({ path, hidden: false })
  const Host = defineComponent({
    setup() {
      useStepAnnouncer(
        () => (at.path === undefined ? undefined : { path: at.path }),
        () => at.hidden
      )
      return () => null
    }
  })
  const { wrapper } = mountWithApp(Host, { api: { host: { id: 'win32' } } })
  mounted = wrapper
  const show = async (next: WorktreeView[]) => {
    useWorktreesStore().worktrees = next
    await flushPromises()
  }
  const go = async (next: Partial<typeof at>) => {
    Object.assign(at, next)
    await flushPromises()
  }
  await show(worktrees)
  return { show, go }
}

describe('Ansage des Schritts (worktree-management/33)', () => {
  it('nennt den neuen Schritt mit dem Namen des Worktrees', async () => {
    const { show } = await view([unprepared])
    expect(liveText.value).toBe('')
    await show([merged])
    expect(liveText.value).toBe('board-04: Aufräumen')
  })

  it('kommt das Board erst nach dem Worktree, ist das noch das erste Lesen; danach zählt der Wechsel', async () => {
    const owned = worktree({
      owner: { kind: 'ticket', feature: 'board', number: '04' },
      state: { kind: 'ahead', commits: 1 }
    })
    const { show } = await view([owned])
    const workflow = useWorkflowStateStore()
    const path = '.scratch/board/issues/04-karte.md'
    workflow.snapshot = snapshot({ tickets: [ticket({ feature: 'board', number: '04', status: 'resolved', path })] })
    await flushPromises()
    workflow.config = defaultConfig(columns, 'P', 'F', 'B')
    await flushPromises()
    expect(liveText.value).toBe('')
    await show([{ ...owned, state: { kind: 'merged' } }])
    expect(liveText.value).toBe('board-04: Aufräumen')
  })

  it('hinter einer Session oder Seite schweigt sie und holt nichts nach', async () => {
    const { show, go } = await view([unprepared])
    await go({ hidden: true })
    await show([merged])
    await go({ hidden: false })
    expect(liveText.value).toBe('')
  })
})
