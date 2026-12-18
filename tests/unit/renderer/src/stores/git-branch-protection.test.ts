import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { useGitBranchesStore } from '@src/renderer/src/stores/git-branches'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { fakeApi } from '../../../api-module'
import { contract } from '@src/shared/contract'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { flushPromises } from '@vue/test-utils'

function setup() {
  setActivePinia(createPinia())
  const api = fakeApi()
  const main = { name: 'main', subject: 'Initial', time: 1700000000000, author: 'Ada' }
  api.gitBar.branches.mockResolvedValue({ ok: true, local: [], remote: [main], defaultRemote: null })
  api.gitActions.run.mockResolvedValue({ ok: false, reason: 'failed' })
  // Nach einem Wechsel liest die Leiste neu; ohne Antwort schrieb sie einen TypeError auf stderr.
  api.answer(contract.gitBar.workingState, () => ({
    ok: true,
    head: 'a'.repeat(40),
    branch: 'neben',
    upstream: null,
    changes: []
  }))
  api.answer(contract.gitBar.stashes, () => ({ ok: true, stashes: [] }))
  return { api, main, store: useGitBranchesStore() }
}

it('P1-A: Keine Freigabe zum Wechseln, wenn sich die Belegung nicht ermitteln lässt', async () => {
  const { api, store } = setup()
  api.gitActions.sessionsInFolder.mockRejectedValue(new Error('Verbindung verloren'))
  await store.switchBranch('neben')
  expect(api.gitActions.run).not.toHaveBeenCalled()
  expect(useNoticesStore().items[0]).toMatchObject({ tone: 'error', text: expect.stringContaining('Belegung') })
})

it('nur die fehlende Vorschau erlaubt nach Rückfrage genau einen Versuch', async () => {
  const { api, store } = setup()
  api.gitActions.sessionsInFolder.mockResolvedValue('preview-unavailable')
  const dialogs = useDialogsStore()
  for (const answer of [false, true, false]) {
    const pending = store.switchBranch('neben')
    await flushPromises()
    expect(dialogs.question).toMatchObject({ name: 'git-preview-unavailable', preferCancel: true })
    dialogs.answer(answer)
    await pending
  }
  expect(api.gitActions.run).toHaveBeenCalledTimes(1)
  expect(api.gitActions.run).toHaveBeenCalledWith({ requestId: 1, action: { kind: 'switch', branch: 'neben' } })
})

it('P1-A: Unbekannte Belegung vom Hauptprozess blockiert und meldet den Grund', async () => {
  const { api, store } = setup()
  api.gitActions.sessionsInFolder.mockResolvedValue(null)
  await store.switchBranch('neben')
  expect(api.gitActions.run).not.toHaveBeenCalled()
  expect(useNoticesStore().items[0]).toMatchObject({ tone: 'error', text: expect.stringContaining('Belegung') })
})
