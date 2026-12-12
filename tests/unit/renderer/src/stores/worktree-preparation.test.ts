import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { PrepareAgainAnswer } from '@src/shared/git/worktree-preparation'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorktreePreparationStore } from '@src/renderer/src/stores/worktree-preparation'

/** „Vorbereiten“ an einem nicht vorbereiteten Worktree (worktree-management/20). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  setActivePinia(createPinia())
})

const PATH = '/repo.worktrees/07-slug'

/** Eine Antwort, die erst kommt, wenn der Test sie gibt. */
function held() {
  let give: (value: PrepareAgainAnswer) => void = () => undefined
  const promise = new Promise<PrepareAgainAnswer>((resolve) => (give = resolve))
  return { promise, give }
}

function following() {
  const store = useWorktreePreparationStore()
  effectScope().run(() => store.follow())
  return store
}

describe('Vorbereiten mit Schritten, Rückfrage und Abbrechen', () => {
  it('zeigt den laufenden Schritt aus dem Hauptprozess und schließt fertig mit „<name> vorbereitet“', async () => {
    const store = following()
    const answer = held()
    api.git.prepareWorktree.mockReturnValue(answer.promise)
    const done = store.open(PATH)
    await flushPromises()
    expect(store.preparing).toMatchObject({ path: PATH, state: 'running' })
    const { requestId } = api.git.prepareWorktree.mock.calls[0]![0]
    expect(api.git.prepareWorktree.mock.calls[0]![0]).toEqual({ path: PATH, requestId })
    api.emit('git.preparation', { requestId: requestId + 1, phase: 'setup' })
    expect(store.preparing?.phase).toBeUndefined()
    api.emit('git.preparation', { requestId, phase: 'copying' })
    expect(store.preparing?.phase).toBe('copying')
    answer.give({ ok: true })
    await done
    expect(store.preparing).toBeUndefined()
    expect(useNoticesStore().notice?.text).toBe('07-slug vorbereitet')
  })

  it('fragt nach nicht zugelassenen Befehlen (Q34); „Ausführen“ schickt genau diese, „Abbrechen“ schließt', async () => {
    const store = following()
    api.git.prepareWorktree.mockResolvedValueOnce({
      ok: false,
      reason: 'approval',
      commands: ['npm ci'],
      origins: [{ file: 'package-lock.json' }]
    })
    await store.open(PATH)
    expect(store.preparing).toMatchObject({
      state: 'asking',
      commands: ['npm ci'],
      origins: [{ file: 'package-lock.json' }]
    })
    api.git.prepareWorktree.mockResolvedValueOnce({ ok: true })
    await store.run()
    expect(api.git.prepareWorktree.mock.calls[1]![0]).toMatchObject({ path: PATH, approved: ['npm ci'] })
    expect(store.preparing).toBeUndefined()

    api.git.prepareWorktree.mockResolvedValueOnce({ ok: false, reason: 'approval', commands: ['npm ci'] })
    await store.open(PATH)
    store.cancel()
    expect(store.preparing).toBeUndefined()
    expect(api.git.cancelPreparation).not.toHaveBeenCalled()
  })

  it('„Abbrechen“ während es läuft bricht genau diese Vorbereitung ab und schließt ohne Meldung', async () => {
    const store = following()
    const answer = held()
    api.git.prepareWorktree.mockReturnValue(answer.promise)
    const done = store.open(PATH)
    await flushPromises()
    const { requestId } = api.git.prepareWorktree.mock.calls[0]![0]
    store.cancel()
    expect(store.preparing?.state).toBe('cancelling')
    expect(api.git.cancelPreparation).toHaveBeenCalledWith({ requestId })
    answer.give({ ok: false, reason: 'cancelled' })
    await done
    expect(store.preparing).toBeUndefined()
    expect(useNoticesStore().notice).toBeUndefined()
  })

  it('scheitert es, bleibt der Dialog mit dem Grund als Wort', async () => {
    const store = following()
    api.git.prepareWorktree.mockResolvedValueOnce({ ok: false, reason: 'setup', command: 'npm ci', exitCode: 1 })
    await store.open(PATH)
    expect(store.preparing).toMatchObject({ state: 'failed', failure: '„npm ci“ endete mit Code 1.' })
    api.git.prepareWorktree.mockResolvedValueOnce({ ok: false, reason: 'held' })
    await store.open(PATH)
    expect(store.preparing).toMatchObject({ state: 'failed', failure: 'Eine Session oder ein Terminal läuft darin.' })
    api.git.prepareWorktree.mockRejectedValueOnce(new Error('weg'))
    await store.open(PATH)
    expect(store.preparing?.state).toBe('failed')
  })
})
