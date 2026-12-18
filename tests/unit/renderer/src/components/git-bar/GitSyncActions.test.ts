import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import type { WorkingState } from '@src/shared/git/working-changes'
import { useGitCheckoutStore } from '@src/renderer/src/stores/git-checkout'
import { useGitSyncStore } from '@src/renderer/src/stores/git-sync'
import { useGitWorkingStore } from '@src/renderer/src/stores/git-working'
import GitBarHeader from '@src/renderer/src/components/git-bar/GitBarHeader.vue'
import GitRemoteDialog from '@src/renderer/src/components/git-bar/GitRemoteDialog.vue'
import GitSyncActions from '@src/renderer/src/components/git-bar/GitSyncActions.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const stateOf = (overrides: Partial<WorkingState> = {}): WorkingState => ({
  head: 'a'.repeat(40),
  branch: 'main',
  upstream: 'origin/main',
  changes: [],
  ...overrides
})

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

describe('GitSyncActions und Stand im Kopf (git-integration/08)', () => {
  it('zeigt Fetch, Pull und Push und startet nur auf Klick (I7, I17)', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useGitCheckoutStore().checkout = { changes: 0, conflicts: 0, ahead: 1, behind: 2, operation: null }
    const mounted = mountWithApp(GitSyncActions, { pinia, props: { state: stateOf() } })
    unmount = () => mounted.wrapper.unmount()
    const { api, wrapper } = mounted
    api.answer(contract.gitBar.syncInfo, () => ({ ok: true, fetchedAt: Date.now() - 3_600_000, remotes: ['origin'] }))
    api.answer(contract.gitBar.workingState, () => ({ ok: true, ...stateOf() }))
    api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))
    api.answer(contract.gitActions.sessionsInFolder, () => [])
    api.answer(contract.gitActions.run, () => ({ ok: true }))
    await flushPromises()

    expect(api.gitActions.run).not.toHaveBeenCalled()
    expect(wrapper.get('[data-action="fetch"]').attributes('aria-label')).toBe('Fetch')
    expect(wrapper.get('[data-action="pull"]').attributes('aria-label')).toBe('Pull (2)')
    expect(wrapper.get('[data-action="push"]').attributes('aria-label')).toBe('Push (1)')

    await wrapper.get('[data-action="fetch"]').trigger('click')
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenCalledWith(expect.objectContaining({ action: { kind: 'fetch' } }))
  })

  it('zeigt „Push (Upstream setzen)“ ohne Upstream und „Stand: …“ im Kopf (I7, I14)', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const sync = useGitSyncStore()
    sync.fetchedAt = null
    const state = stateOf({ upstream: null })
    const head = mountWithApp(GitBarHeader, { pinia, props: { state } })
    unmount = () => head.wrapper.unmount()
    expect(head.wrapper.get('.sub').text()).toContain('kein Upstream')
    expect(head.wrapper.get('.sub').text()).toContain('Stand: nie geholt')

    sync.fetchedAt = Date.now() - 10_000
    await flushPromises()
    expect(head.wrapper.get('.sub').text()).toContain('Stand: gerade eben')
  })

  it('wählt im Remote-Dialog ein Remote für push -u bei mehreren Remotes (I14)', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const sync = useGitSyncStore()
    const working = useGitWorkingStore()
    const mounted = mountWithApp(GitRemoteDialog, {
      pinia,
      props: { picker: { branch: 'feat', remotes: ['upstream', 'origin'], preferred: 'origin' } }
    })
    unmount = () => mounted.wrapper.unmount()
    const { api, wrapper } = mounted
    api.answer(contract.gitBar.workingState, () => ({ ok: true, ...stateOf({ branch: 'feat', upstream: null }) }))
    api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))
    api.answer(contract.gitBar.syncInfo, () => ({ ok: true, fetchedAt: null, remotes: ['upstream', 'origin'] }))
    api.answer(contract.gitActions.run, () => ({ ok: true }))
    await working.load()
    await sync.loadSyncInfo()

    const pushPromise = sync.push()
    await flushPromises()
    await wrapper.get('select').setValue('upstream')
    await wrapper.get('.confirm').trigger('click')
    expect(await pushPromise).toBe(true)
    expect(api.gitActions.run).toHaveBeenCalledWith(
      expect.objectContaining({ action: { kind: 'push-upstream', remote: 'upstream', branch: 'feat' } })
    )
  })
})
