import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeCleanUpDialog from '@src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorktreeManagementStore } from '@src/renderer/src/stores/worktree-management'
import { worktrees } from '@src/shared/contract/worktrees'
import type { Session } from '@src/shared/session'
import { session } from '@tests/unit/builders'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const PATH = '/repo.worktrees/terminal-35'
const BRANCH = 'minimap/terminal/35-a'
const REFUSED = "fatal: '/repo.worktrees/terminal-35' contains modified or untracked files, use --force to delete it"

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function facts(wrapper: { findAll(selector: string): { text(): string }[] }): string[][] {
  const values = wrapper.findAll('dd').map((one) => one.text())
  return wrapper.findAll('dt').map((name, index) => [name.text(), values[index] ?? ''])
}

async function open(api: FakeApi, sessions: Session[] = []) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSessionsStore().sessions = sessions
  const onClose = vi.fn()
  const { wrapper } = mountWithApp(WorktreeCleanUpDialog, {
    props: { path: PATH, keepsBranch: true, onClose },
    attach: true,
    api,
    pinia
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, onClose, store: useWorktreeManagementStore() }
}

function api(answer: Awaited<ReturnType<FakeApi['worktrees']['removeWorktree']>> = { ok: true }): FakeApi {
  const fake = createFakeApi()
  fake.answer(worktrees.cleanUpPreview, ({ path }) => ({
    ok: true,
    path,
    branch: BRANCH,
    ignored: ['.env'],
    untracked: []
  }))
  fake.answer(worktrees.removeWorktree, () => answer)
  return fake
}

describe('Rückfrage „Worktree entfernen …“ (worktree-management/17, Q36)', () => {
  it('nennt Ordner, den Branch unter „Bleibt“, die Sessions und die ignorierten Dateien', async () => {
    const { wrapper } = await open(api(), [
      session({ id: 'a', title: 'Statusleiste', status: 'ended', worktree: PATH })
    ])
    expect(wrapper.get('dialog').attributes('role')).toBe('alertdialog')
    expect(wrapper.get('h1').text()).toBe('terminal-35 entfernen?')
    expect(facts(wrapper)).toEqual([
      ['Ordner', PATH],
      ['Bleibt', BRANCH],
      ['Nicht mehr fortsetzbar', 'Statusleiste'],
      ['Geht verloren', '.env']
    ])
    expect(wrapper.get('button.confirm').text()).toBe('Entfernen')
  })

  it('„Entfernen“ entfernt nur den Ordner und schließt die Rückfrage', async () => {
    const fake = api()
    const { wrapper, store } = await open(fake)
    store.removeWorktree(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(fake.worktrees.removeWorktree).toHaveBeenCalledWith({ path: PATH, end: [] })
    expect(fake.worktrees.cleanUp).not.toHaveBeenCalled()
    expect(store.removingWorktree).toBeUndefined()
    expect(useNoticesStore().notice?.text).toBe('terminal-35 entfernt')
  })

  it("verweigert Git, bleibt sie offen mit dem Grund und Git's erster Zeile", async () => {
    const { wrapper, store } = await open(api({ ok: false, reason: 'remove-refused', gitMessage: REFUSED }))
    store.removeWorktree(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(store.removingWorktree).toBe(PATH)
    expect(wrapper.get('[role="alert"]').text()).toBe('Git hat das Entfernen verweigert. Der Worktree bleibt.')
    expect(wrapper.get('.git-message').text()).toBe(REFUSED)
    expect(wrapper.get('button.confirm').attributes('disabled')).toBeDefined()
  })

  it('ein anderer Grund ohne Zeile von Git', async () => {
    const { wrapper, store } = await open(api({ ok: false, reason: 'changed' }))
    store.removeWorktree(PATH)
    await wrapper.get('button.confirm').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Nicht mehr sauber oder voraus. Nichts wurde entfernt.')
    expect(wrapper.find('.git-message').exists()).toBe(false)
  })
})
