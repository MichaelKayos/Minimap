import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import type { WorkingState } from '@src/shared/git/working-changes'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitBranchesStore } from '@src/renderer/src/stores/git-branches'
import { useViewStore } from '@src/renderer/src/stores/view'
import GitBranchMenu from '@src/renderer/src/components/git-bar/GitBranchMenu.vue'
import { mountWithApp } from '@tests/unit/mount'

const HASH = 'a'.repeat(40)
const STATE: WorkingState = {
  head: HASH,
  branch: 'main',
  upstream: 'origin/main',
  changes: []
}

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountMenu() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(GitBranchMenu, {
    pinia,
    props: { label: 'main' }
  })
  unmount = () => mounted.wrapper.unmount()

  mounted.api.answer(contract.gitBar.branches, () => ({
    ok: true,
    defaultRemote: 'main',
    local: [
      {
        name: 'main',
        current: true,
        upstream: 'origin/main',
        ahead: 2,
        behind: 0,
        time: 1_700_000_200_000,
        worktree: null
      },
      {
        name: 'feature/a',
        current: false,
        upstream: 'origin/feature/a',
        ahead: 0,
        behind: 1,
        time: 1_700_000_100_000,
        worktree: null
      },
      {
        name: 'feature/wt',
        current: false,
        upstream: null,
        ahead: 0,
        behind: 0,
        time: 1_700_000_050_000,
        worktree: 'alpha'
      }
    ],
    remote: [
      { name: 'main', time: 1_700_000_200_000, author: 'Ada', subject: 'Init' },
      { name: 'feature/remote', time: 1_700_000_150_000, author: 'Grace', subject: 'Remote' }
    ]
  }))
  mounted.api.answer(contract.gitBar.workingState, () => ({ ok: true, ...STATE }))
  mounted.api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))
  mounted.api.answer(contract.gitBar.stashes, () => ({ ok: true, stashes: [] }))
  mounted.api.answer(contract.gitActions.sessionsInFolder, () => [])
  mounted.api.answer(contract.gitActions.run, () => ({ ok: true }))
  return mounted
}

describe('GitBranchMenu (git-integration/11)', () => {
  it('öffnet das Menü mit Remote-Branches-Zähler, ✓, ↑↓, Worktree-Sperre und Mülleimern', async () => {
    const { wrapper } = mountMenu()

    await wrapper.get('.branch-button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-action="remote-branches"]').text()).toContain('Remote-Branches')
    expect(wrapper.get('[data-action="remote-branches"]').text()).toContain('origin 2')

    const currentRow = wrapper.get('[data-branch="main"]')
    expect(currentRow.text()).toContain('✓')
    expect(currentRow.text()).toContain('↑2')

    const featureRow = wrapper.get('[data-branch="feature/a"]')
    expect(featureRow.text()).toContain('↓1')
    expect((featureRow.element as HTMLButtonElement).disabled).toBe(false)

    const wtRow = wrapper.get('[data-branch="feature/wt"]')
    expect(wtRow.text()).toContain('in Worktree alpha')
    expect((wtRow.element as HTMLButtonElement).disabled).toBe(true)

    // Mülleimer gesperrt für aktuellen Branch und Worktree, aktiv für normalen Branch.
    expect((wrapper.get('[data-delete-branch="main"]').element as HTMLButtonElement).disabled).toBe(true)
    expect((wrapper.get('[data-delete-branch="feature/wt"]').element as HTMLButtonElement).disabled).toBe(true)
    expect((wrapper.get('[data-delete-branch="feature/a"]').element as HTMLButtonElement).disabled).toBe(false)
  })

  it('wechselt auf Klick, öffnet Remote-Branches im Feld und startet Löschen per Mülleimer', async () => {
    const { wrapper, api } = mountMenu()

    await wrapper.get('.branch-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-action="remote-branches"]').trigger('click')
    await flushPromises()
    expect(useViewStore().panes.some((pane) => pane.content?.kind === 'gitRemoteBranches')).toBe(true)

    await wrapper.get('.branch-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-action="new-branch"]').trigger('click')
    expect(useGitBranchesStore().newBranchOpen).toBe(true)

    await wrapper.get('.branch-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-branch="feature/a"]').trigger('click')
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'switch', branch: 'feature/a' }
    })

    await wrapper.get('.branch-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-delete-branch="feature/a"]').trigger('click')
    await flushPromises()
    expect(useDialogsStore().question?.title).toBe('feature/a löschen?')
    useDialogsStore().answer(true)
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenLastCalledWith({
      requestId: 2,
      action: { kind: 'delete-branch', branch: 'feature/a' }
    })
  })
})
