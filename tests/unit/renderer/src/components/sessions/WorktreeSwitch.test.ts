import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import WorktreeSwitch from '@src/renderer/src/components/sessions/WorktreeSwitch.vue'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { mountWithApp } from '@tests/unit/mount'

// Der Schalter nennt den Zustand des vorgewählten Worktrees (worktree-management/20).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const PATH = '/repo.worktrees/07-slug'
const view = (fields: Partial<WorktreeView> = {}): WorktreeView => ({
  path: PATH,
  branch: 'minimap/board/07-slug',
  base: 'main',
  owner: { kind: 'ticket', feature: 'board', number: '07' },
  state: { kind: 'ahead', commits: 2 },
  since: 1,
  ...fields
})

async function entry(worktrees: WorktreeView[], checkbox = false) {
  const { wrapper } = mountWithApp(WorktreeSwitch, {
    props: { subject: { ticket: '.scratch/board/issues/07-slug.md' }, checkbox }
  })
  mounted = wrapper
  const store = useWorktreesStore()
  store.support = 'git'
  store.worktrees = worktrees
  await flushPromises()
  return wrapper
}

describe('WorktreeSwitch: Zustand des vorgewählten Worktrees', () => {
  it.each([false, true])(
    'Knopf und Kästchen (%s): „07-slug · 2 Commits voraus“, der zugängliche Name vollständig',
    async (checkbox) => {
      const wrapper = await entry([view()], checkbox)
      const control = wrapper.get(checkbox ? 'input' : 'button')
      expect(wrapper.get('.switch-name').text()).toBe('07-slug')
      expect(wrapper.get('.switch-state').text()).toBe('· 2 Commits voraus')
      expect(control.attributes('aria-label')).toBe('Worktree 07-slug · 2 Commits voraus')
    }
  )

  it('mit „nicht vorbereitet“ wie im Reiter', async () => {
    const wrapper = await entry([view({ state: { kind: 'clean' }, unprepared: true })])
    expect(wrapper.get('button').attributes('aria-label')).toBe('Worktree 07-slug · sauber · nicht vorbereitet')
  })

  it('zusammengeführt: nicht vorgewählt, kein Name und kein Zustand', async () => {
    const wrapper = await entry([view({ state: { kind: 'merged' } })])
    expect(wrapper.find('.switch-name').exists()).toBe(false)
    expect(wrapper.find('.switch-state').exists()).toBe(false)
  })
})

describe('WorktreeSwitch: ohne bekannten Zustand', () => {
  it('nur der Name, kein Wort „Worktree“ dahinter', async () => {
    const wrapper = await entry([view({ state: null })])
    expect(wrapper.get('button').text()).toBe('07-slug')
    expect(wrapper.get('button').attributes('aria-label')).toBe('Worktree 07-slug')
  })
})
