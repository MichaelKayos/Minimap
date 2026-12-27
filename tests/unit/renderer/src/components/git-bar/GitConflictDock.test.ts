import { useGitCheckoutStore } from '@src/renderer/src/stores/git-checkout'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import type { OpenOperation } from '@src/shared/git/git-actions'
import type { WorkingChange, WorkingState } from '@src/shared/git/working-changes'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitCommitStore } from '@src/renderer/src/stores/git-commit'
import { useGitConflictsStore } from '@src/renderer/src/stores/git-conflicts'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import GitConflictDock from '@src/renderer/src/components/git-bar/GitConflictDock.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const change = (path: string, kind: WorkingChange['change'] = 'conflict'): WorkingChange => ({
  path,
  from: null,
  change: kind,
  staging: 'unstaged',
  staged: null,
  unstaged: null
})

const makeState = (changes: WorkingChange[]): WorkingState => ({
  head: 'a'.repeat(40),
  branch: 'main',
  upstream: 'origin/main',
  changes
})

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountDock(operation: OpenOperation, changes: WorkingChange[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(GitConflictDock, {
    pinia,
    props: { operation, state: makeState(changes) }
  })
  unmount = () => mounted.wrapper.unmount()
  const { api } = mounted
  api.answer(contract.gitActions.run, () => ({ ok: true }))
  api.answer(contract.gitActions.sessionsInFolder, () => [])
  api.answer(contract.gitBar.workingState, () => ({ ok: true, ...makeState([]) }))
  api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))
  api.answer(contract.gitBar.syncInfo, () => ({ ok: true, fetchedAt: null, remotes: ['origin'] }))
  return { wrapper: mounted.wrapper, api }
}

describe('GitConflictDock (git-integration/09)', () => {
  it('zeigt beim Merge die Merge-Commit-Nachricht, sperrt Fortsetzen bei Konflikten und aktiviert Mit Claude lösen (I9, I23)', () => {
    const { wrapper } = mountDock('merge', [change('a.ts')])
    expect(wrapper.find('.merge-message').exists()).toBe(true)
    expect(wrapper.get('.merge-message').text()).toContain('origin/main')
    expect(wrapper.get('[data-action="abort"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-action="claude"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-action="continue"]').attributes('disabled')).toBeDefined()
  })

  it('zeigt beim Rebase keine Merge-Nachricht und aktiviert Fortsetzen, sobald alle Konflikte gelöst sind', async () => {
    const { wrapper, api } = mountDock('rebase', [])
    expect(wrapper.find('.merge-message').exists()).toBe(false)
    expect(wrapper.get('[data-action="claude"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-action="continue"]').attributes('disabled')).toBeUndefined()

    await wrapper.get('[data-action="continue"]').trigger('click')
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenCalledWith(
      expect.objectContaining({ action: { kind: 'continue', operation: 'rebase' } })
    )
  })

  it('Abbrechen öffnet die Rückfrage und Mit Claude lösen startet eine Session im Hauptordner', async () => {
    const { wrapper, api } = mountDock('merge', [change('src/a.ts')])
    const dialogs = useDialogsStore()
    const start = vi.spyOn(useNewSessionStore(), 'startNewSession').mockResolvedValue()

    await wrapper.get('[data-action="claude"]').trigger('click')
    await flushPromises()
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ folder: '', name: 'Konflikte lösen' }))

    await wrapper.get('[data-action="abort"]').trigger('click')
    await flushPromises()
    expect(dialogs.question?.title).toBe('Merge abbrechen?')
    dialogs.answer(true)
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenCalledWith(
      expect.objectContaining({ action: { kind: 'abort', operation: 'merge' } })
    )
  })

  it('zeigt einen Fehler als Wort, wenn Abbrechen oder Fortsetzen scheitert', async () => {
    const { wrapper } = mountDock('merge', [])
    useGitConflictsStore().failure = { step: 'continue', reason: 'failed', gitMessage: 'boom' }
    await flushPromises()
    expect(wrapper.get('.conflict-failure').text()).toContain('Fortsetzen')
    expect(wrapper.get('.conflict-failure').attributes('title')).toBe('boom')
  })

  it('zeigt einen Stage-Fehler beim Vormerken einer Konfliktdatei als role="alert"', async () => {
    const { wrapper } = mountDock('merge', [change('a.ts')])
    useGitCommitStore().failure = { step: 'stage', reason: 'failed', gitMessage: 'index.lock' }
    await flushPromises()
    const alert = wrapper.get('.conflict-failure[role="alert"]')
    expect(alert.text()).toContain('Vormerken')
    expect(alert.attributes('title')).toBe('index.lock')
  })
})

it('zeigt den tatsächlichen Merge-Betreff und sperrt Fortsetzen schon vor der Dateiliste', async () => {
  const { wrapper } = mountDock('merge', [])
  useGitCheckoutStore().checkout = { operation: 'merge', changes: 0, ahead: 0, behind: 0, conflicts: 1 }
  await wrapper.setProps({ state: { ...makeState([]), mergeSubject: 'Merge main into topic' } })
  expect(wrapper.get('.merge-message').text()).toBe('Merge main into topic')
  expect(wrapper.get('[data-action="continue"]').attributes('disabled')).toBeDefined()
  expect(wrapper.get('[data-action="claude"]').attributes('disabled')).toBeDefined()
})
