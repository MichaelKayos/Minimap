import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitActionsStore } from '@src/renderer/src/stores/git-actions'
import GitRemoteBranchesPane from '@src/renderer/src/components/git-bar/GitRemoteBranchesPane.vue'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const HASH = 'a'.repeat(40)

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountPane(defaultRemote: string | null = 'main', qualified = false, hosted = false) {
  const api = createFakeApi()
  api.answer(contract.gitBar.branches, () => ({
    ok: true,
    defaultRemote,
    ...(hosted && { manager: { host: 'GitHub', url: 'https://github.com/org/demo/branches' } }),
    local: [
      {
        name: 'main',
        current: true,
        upstream: 'origin/main',
        ahead: 0,
        behind: 0,
        time: 1_700_000_000_000,
        worktree: null
      }
    ],
    remote: [
      { name: 'main', time: 1_700_000_000_000, author: 'Ada', subject: 'Start' },
      {
        ...(qualified && { tip: HASH, proof: 'a'.repeat(64) }),
        name: 'feature/remote',
        time: 1_700_000_100_000,
        author: 'Grace',
        subject: 'Neu'
      }
    ]
  }))
  api.answer(contract.gitBar.syncInfo, () => ({
    ok: true,
    fetchedAt: 1_700_000_000_000,
    remotes: ['origin']
  }))
  api.answer(contract.gitBar.workingState, () => ({
    ok: true,
    head: HASH,
    branch: 'main',
    upstream: 'origin/main',
    changes: []
  }))
  api.answer(contract.gitBar.history, () => ({ ok: true, line: [], more: false }))
  api.answer(contract.gitBar.stashes, () => ({ ok: true, stashes: [] }))
  api.answer(contract.gitActions.sessionsInFolder, () => [])
  api.answer(contract.gitActions.run, () => ({ ok: true }))

  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(GitRemoteBranchesPane, {
    api,
    pinia,
    props: { pane: 'p1' }
  })
  unmount = () => mounted.wrapper.unmount()
  return mounted
}

describe('GitRemoteBranchesPane (git-integration/11)', () => {
  it('zeigt Branches auf origin, sperrt den Standard-Branch und bietet Auschecken, Löschen und Fetch', async () => {
    const { wrapper, api } = mountPane()
    await flushPromises()

    const mainRow = wrapper.get('[data-remote-branch="main"]')
    expect(mainRow.text()).toContain('main')
    expect(mainRow.text()).toContain('Ada')
    expect(mainRow.find('[data-action="checkout"]').exists()).toBe(false)
    expect((mainRow.get('[data-action="delete"]').element as HTMLButtonElement).disabled).toBe(true)

    const remoteRow = wrapper.get('[data-remote-branch="feature/remote"]')
    expect(remoteRow.text()).toContain('Grace')
    expect(remoteRow.find('[data-action="checkout"]').exists()).toBe(true)
    expect((remoteRow.get('[data-action="delete"]').element as HTMLButtonElement).disabled).toBe(true)

    // Auschecken nutzt track (I25).
    await remoteRow.get('[data-action="checkout"]').trigger('click')
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'track', remote: 'origin', branch: 'feature/remote' }
    })

    await remoteRow.get('[data-action="delete"]').trigger('click')
    expect(useDialogsStore().question).toBeFalsy()
    expect(api.gitActions.run).toHaveBeenCalledTimes(1)

    // Fetch lädt neu.
    await wrapper.get('[data-action="fetch"]').trigger('click')
    await flushPromises()
    expect(api.gitActions.run).toHaveBeenLastCalledWith({
      requestId: 2,
      action: { kind: 'fetch' }
    })
  })

  it('übergibt nur das geprüfte Ziel samt Spitze', async () => {
    const { wrapper, api } = mountPane('main', true)
    await flushPromises()
    await wrapper.get('[data-remote-branch="feature/remote"] [data-action="delete"]').trigger('click')
    await flushPromises()
    expect(api.gitBar.history).toHaveBeenCalled()
    expect(api.gitActions.run.mock.calls[0]?.[0].action).toEqual({
      kind: 'delete-remote-branch',
      remote: 'origin',
      branch: 'feature/remote',
      tip: HASH,
      proof: 'a'.repeat(64)
    })
  })
  it.each([null, 'anderer'])(
    'P1-C: bei unbekanntem oder veraltetem Standardbranch (%s) keine Löschung',
    async (name) => {
      const { wrapper, api } = mountPane(name)
      await flushPromises()
      expect(wrapper.get('[data-remote-branch="feature/remote"] [data-action="delete"]').attributes('title')).toContain(
        'Git-Anbieter'
      )
      for (const button of wrapper.findAll('[data-action="delete"]')) {
        expect(button.attributes('disabled')).toBeDefined()
        await button.trigger('click')
      }
      expect(api.gitActions.run).not.toHaveBeenCalled()
    }
  )

  it('zeigt bei geschlossener Git-Leiste die Laufzeile für Fetch/Löschen mit Abbrechen', async () => {
    const { wrapper, api } = mountPane()
    await flushPromises()

    useGitActionsStore().running = {
      requestId: 9,
      action: { kind: 'delete-remote-branch', remote: 'origin', branch: 'feature/remote' },
      output: '',
      open: false
    }
    await flushPromises()

    expect(wrapper.get('.run-line').text()).toContain('git push origin --delete feature/remote')
    await wrapper.get('.run-line [data-action="cancel"]').trigger('click')
    expect(api.gitActions.cancel).toHaveBeenCalledWith({ requestId: 9 })
  })
})

it('D34 öffnet die Branchverwaltung nur durch Klick und löscht dabei nichts', async () => {
  const { wrapper, api } = mountPane('main', false, true)
  await flushPromises()
  expect(api.app.openExternal).not.toHaveBeenCalled()
  await wrapper.get('[data-action="manage-branches"]').trigger('click')
  expect(api.app.openExternal).toHaveBeenCalledWith({ url: 'https://github.com/org/demo/branches' })
  expect(api.gitActions.run).not.toHaveBeenCalled()
})
