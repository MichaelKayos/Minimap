import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import type { WorkingState } from '@src/shared/git/working-changes'
import { useGitBranchesStore } from '@src/renderer/src/stores/git-branches'
import GitNewBranchDialog from '@src/renderer/src/components/git-bar/GitNewBranchDialog.vue'
import { mountWithApp } from '@tests/unit/mount'

const HASH = '1234567890abcdef1234567890abcdef12345678'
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

describe('GitNewBranchDialog (git-integration/11)', () => {
  it('prüft den Namen, legt den neuen Branch an und wechselt dorthin', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const mounted = mountWithApp(GitNewBranchDialog, {
      pinia,
      props: { state: STATE }
    })
    unmount = () => mounted.wrapper.unmount()

    mounted.api.answer(contract.gitActions.run, () => ({ ok: true }))
    mounted.api.answer(contract.gitBar.branches, () => ({ ok: true, local: [], remote: [], defaultRemote: null }))
    mounted.api.answer(contract.gitBar.workingState, () => ({ ok: true, ...STATE }))
    mounted.api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))

    const store = useGitBranchesStore()
    store.openNewBranch()

    const submit = mounted.wrapper.get('button[type="submit"]')
    expect((submit.element as HTMLButtonElement).disabled).toBe(true)

    const input = mounted.wrapper.get('input[type="text"]')
    await input.setValue('--ungueltig')
    expect((submit.element as HTMLButtonElement).disabled).toBe(true)
    expect(mounted.wrapper.text()).toContain('Ungültiger Branch-Name.')

    await input.setValue('feature/neu')
    expect((submit.element as HTMLButtonElement).disabled).toBe(false)

    await mounted.wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mounted.api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'create-branch', branch: 'feature/neu' }
    })
    expect(store.newBranchOpen).toBe(false)
  })
})
