import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useGitCheckoutStore } from '@src/renderer/src/stores/git-checkout'
import { useGitConflictsStore, type DivergedPrompt } from '@src/renderer/src/stores/git-conflicts'
import GitDivergedDialog from '@src/renderer/src/components/git-bar/GitDivergedDialog.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const defaultPrompt: DivergedPrompt = {
  branch: 'main',
  upstream: 'origin/main',
  ahead: 2,
  behind: 3
}

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountDialog(prompt: DivergedPrompt = defaultPrompt) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(GitDivergedDialog, { pinia, props: { prompt } })
  unmount = () => mounted.wrapper.unmount()
  return mounted.wrapper
}

describe('GitDivergedDialog (git-integration/09)', () => {
  it('zeigt Upstream, voraus/zurück und die drei Optionen Mergen, Rebasen, Abbrechen (I8)', () => {
    const wrapper = mountDialog()
    expect(wrapper.get('h1').text()).toBe('Auseinandergelaufen')
    expect(wrapper.text()).toContain('origin/main')
    expect(wrapper.text()).toContain('2 voraus')
    expect(wrapper.text()).toContain('3 zurück')
    expect(wrapper.get('[data-action="merge"]').text()).toBe('Mergen')
    expect(wrapper.get('[data-action="rebase"]').text()).toBe('Rebasen')
    expect(wrapper.get('.cancel').text()).toContain('Abbrechen')
  })

  it('ruft chooseDiverged für Mergen und Rebasen und cancelDiverged für Abbrechen auf', async () => {
    const wrapper = mountDialog()
    const conflicts = useGitConflictsStore()
    const choose = vi.spyOn(conflicts, 'chooseDiverged')
    const cancel = vi.spyOn(conflicts, 'cancelDiverged')

    await wrapper.get('[data-action="merge"]').trigger('click')
    await flushPromises()
    expect(choose).toHaveBeenCalledWith('merge')

    const wrapper2 = mountDialog()
    const conflicts2 = useGitConflictsStore()
    const choose2 = vi.spyOn(conflicts2, 'chooseDiverged')
    await wrapper2.get('[data-action="rebase"]').trigger('click')
    await flushPromises()
    expect(choose2).toHaveBeenCalledWith('rebase')

    const wrapper3 = mountDialog()
    const conflicts3 = useGitConflictsStore()
    const cancel3 = vi.spyOn(conflicts3, 'cancelDiverged')
    await wrapper3.get('.cancel').trigger('click')
    await flushPromises()
    expect(cancel3).toHaveBeenCalledTimes(1)
    expect(cancel).not.toHaveBeenCalled()
  })

  it('übernimmt nachlaufende ahead/behind-Werte reaktiv aus dem Checkout-Store', async () => {
    const wrapper = mountDialog({ branch: 'main', upstream: 'origin/main', ahead: 0, behind: 0 })
    expect(wrapper.find('.facts').exists()).toBe(false)

    useGitCheckoutStore().checkout = { changes: 0, conflicts: 0, ahead: 4, behind: 5, operation: null }
    await flushPromises()
    expect(wrapper.get('.facts').text()).toContain('4 voraus')
    expect(wrapper.get('.facts').text()).toContain('5 zurück')
  })
})
