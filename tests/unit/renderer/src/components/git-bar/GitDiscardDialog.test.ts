import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import { contract } from '@src/shared/contract'
import type { GitFileRow } from '@src/renderer/src/git-bar/file-rows'
import { useGitDiscardStore } from '@src/renderer/src/stores/git-discard'
import GitDiscardDialog from '@src/renderer/src/components/git-bar/GitDiscardDialog.vue'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const row = (path: string, change: GitFileRow['change'] = 'modified'): GitFileRow => {
  const at = path.lastIndexOf('/')
  return {
    key: `w:${path}`,
    path,
    folder: at < 0 ? '' : path.slice(0, at),
    name: at < 0 ? path : path.slice(at + 1),
    change,
    lines: null,
    target: { kind: change === 'untracked' ? 'untracked' : 'unstaged', path, from: null }
  }
}

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

function mountDialog() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(GitDiscardDialog, { pinia })
  unmount = () => mounted.wrapper.unmount()
  const { api } = mounted
  api.answer(contract.gitActions.sessionsInFolder, () => [])
  api.answer(contract.gitActions.run, () => ({ ok: true }))
  api.answer(contract.gitBar.workingState, () => ({
    ok: true,
    head: null,
    branch: 'main',
    upstream: null,
    changes: []
  }))
  return { wrapper: mounted.wrapper, api, store: useGitDiscardStore() }
}

describe('GitDiscardDialog (git-integration/06)', () => {
  it('nennt verfolgte Dateien und laufende Sessions (I4, I5); Bestätigen verwirft und schließt', async () => {
    const { wrapper, api, store } = mountDialog()
    api.answer(contract.gitActions.sessionsInFolder, () => [
      { id: sid('s1'), title: 'Ticket bauen', status: 'running' }
    ])

    await store.request([row('src/a.ts', 'modified'), row('frisch.txt', 'modified')])
    await flushPromises()

    const dialog = wrapper.get('.discard-dialog')
    expect(dialog.get('h1').text()).toBe('2 Änderungen verwerfen?')
    expect(dialog.text()).toContain('src/a.ts')
    expect(dialog.text()).toContain('frisch.txt')
    expect(dialog.find('.untracked-warning').exists()).toBe(false)
    expect(dialog.get('.sessions-warning').text()).toBe('1 Session arbeitet in diesem Ordner: Ticket bauen')
    expect(dialog.get('.confirm').classes()).toContain('danger')

    await dialog.get('.confirm').trigger('click')
    await flushPromises()

    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'discard', tracked: ['src/a.ts', 'frisch.txt'], untracked: [] }
    })
    expect(api.gitBar.workingState).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.discard-dialog').exists()).toBe(false)
  })

  it('lässt Hinweise für neue Dateien und Sessions weg, wenn keine betroffen sind; Abbrechen verwirft nichts', async () => {
    const { wrapper, api, store } = mountDialog()
    await store.request([row('src/a.ts', 'modified')])
    await flushPromises()

    const dialog = wrapper.get('.discard-dialog')
    expect(dialog.get('h1').text()).toBe('a.ts verwerfen?')
    expect(dialog.find('.untracked-warning').exists()).toBe(false)
    expect(dialog.find('.sessions-warning').exists()).toBe(false)

    await dialog.get('.cancel').trigger('click')
    await flushPromises()

    expect(api.gitActions.run).not.toHaveBeenCalled()
    expect(wrapper.find('.discard-dialog').exists()).toBe(false)
  })

  it('zeigt bei einem Fehler das Wort aus gitActions.reasons und bleibt offen', async () => {
    const { wrapper, api, store } = mountDialog()
    api.answer(contract.gitActions.run, () => ({ ok: false, reason: 'worktree' }))

    await store.request([row('src/a.ts')])
    await flushPromises()

    await wrapper.get('.confirm').trigger('click')
    await flushPromises()

    expect(wrapper.get('.discard-dialog .failure').text()).toBe('Verwerfen: Nur im Hauptordner')
  })
})
