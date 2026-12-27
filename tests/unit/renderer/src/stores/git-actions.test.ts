import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { GitActionOutcome } from '@src/shared/git/git-actions'
import { useGitActionsStore } from '@src/renderer/src/stores/git-actions'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { sid } from '@tests/fakes/session-id'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

function following() {
  const store = useGitActionsStore()
  effectScope().run(() => store.follow())
  return store
}

/** Eine Antwort, die erst kommt, wenn der Test sie gibt. */
function held() {
  let give: (value: GitActionOutcome) => void = () => undefined
  const promise = new Promise<GitActionOutcome>((resolve) => (give = resolve))
  return { promise, give }
}

describe('Git-Aktionen der Leiste (git-integration/04)', () => {
  it('wechselt erst beim eigenen Push die Laufzeile und beantwortet die Rückfrage genau einmal', async () => {
    const store = following()
    const answer = held()
    api.gitActions.run.mockReturnValue(answer.promise)
    const pending = store.run({ kind: 'commit', manual: true, message: 'A', publish: {} })
    await flushPromises()
    const requestId = store.running!.requestId
    api.emit('gitActions.publishing', { requestId: requestId + 1, force: false })
    expect(store.running?.action.kind).toBe('commit')
    api.emit('gitActions.publishing', { requestId, force: false })
    expect(store.running?.action.kind).toBe('push')
    api.emit('gitActions.question', {
      requestId: 8,
      title: 'Push abgewiesen',
      body: 'origin/main',
      action: 'Force Push'
    })
    const dialogs = useDialogsStore()
    expect(dialogs.question).toMatchObject({ destructive: true, body: 'origin/main' })
    dialogs.answer(true)
    await flushPromises()
    expect(api.gitActions.answer).toHaveBeenCalledExactlyOnceWith({ requestId: 8, confirmed: true })
    api.emit('gitActions.publishing', { requestId, force: true })
    expect(store.running?.action.kind).toBe('force-push')
    answer.give({ ok: true })
    expect(await pending).toEqual({ ok: true })
  })
  it('Fetch: Ausgabe sammelt sich, die Abfrage klappt das Terminal auf, Tasten gehen an den Lauf', async () => {
    const store = following()
    const answer = held()
    api.gitActions.run.mockReturnValue(answer.promise)
    const done = store.run({ kind: 'fetch' })
    await flushPromises()
    const { requestId } = api.gitActions.run.mock.calls[0]![0]
    api.emit('gitActions.output', { requestId: requestId + 1, data: 'fremd' })
    api.emit('gitActions.output', { requestId, data: "Username for 'https://x': " })
    expect(store.running).toMatchObject({ output: "Username for 'https://x': ", open: false })
    api.emit('gitActions.prompt', { requestId })
    expect(store.running?.open).toBe(true)
    store.input('me\r')
    store.resize(80, 12)
    expect(api.gitActions.input).toHaveBeenCalledWith({ requestId, data: 'me\r' })
    expect(api.gitActions.resize).toHaveBeenCalledWith({ requestId, cols: 80, rows: 12 })
    answer.give({ ok: true })
    expect(await done).toEqual({ ok: true })
    expect(store.running).toBeUndefined()
    expect(store.last).toEqual({ action: { kind: 'fetch' }, result: { ok: true } })
  })

  it('eine zweite Aktion im selben Fenster während der ersten: busy, ohne Anfrage', async () => {
    const store = following()
    const answer = held()
    api.gitActions.run.mockReturnValue(answer.promise)
    const first = store.run({ kind: 'commit', message: 'm' })
    expect(await store.run({ kind: 'fetch' })).toEqual({ ok: false, reason: 'busy' })
    expect(api.gitActions.run).toHaveBeenCalledTimes(1)
    answer.give({ ok: false, reason: 'failed', gitMessage: 'x' })
    await first
    expect(store.last?.result).toMatchObject({ reason: 'failed' })
  })

  it('Abbrechen schickt cancel für den laufenden Lauf', async () => {
    const store = following()
    api.gitActions.run.mockReturnValue(held().promise)
    void store.run({ kind: 'push' })
    await flushPromises()
    const { requestId } = api.gitActions.run.mock.calls[0]![0]
    store.cancel()
    expect(api.gitActions.cancel).toHaveBeenCalledWith({ requestId })
  })

  it('bei verlorener Antwort bleibt das Ergebnis ungewiss und der Auftrag wird nicht wiederholt', async () => {
    const store = following()
    api.gitActions.run.mockRejectedValue(new Error('weg'))
    expect(await store.run({ kind: 'commit', message: 'm' })).toEqual({ ok: false, reason: 'uncertain' })
    expect(api.gitActions.run).toHaveBeenCalledOnce()
  })

  it('Rückfrage nur vor Wechseln, Pull, Verwerfen und Stash (I4); Sessions aus dem Hauptprozess', async () => {
    const store = following()
    const sessions = [{ id: sid('a'), title: 'Board', status: 'running' as const }]
    api.gitActions.sessionsInFolder.mockResolvedValue(sessions)
    expect(await store.preflight({ kind: 'switch', branch: 'x' })).toEqual(sessions)
    expect(await store.preflight({ kind: 'pull', mode: 'ff-only' })).toEqual(sessions)
    expect(await store.preflight({ kind: 'discard', tracked: ['a'], untracked: [] })).toEqual(sessions)
    expect(await store.preflight({ kind: 'stash-push' })).toEqual(sessions)
    expect(await store.preflight({ kind: 'stage', paths: ['a'] })).toEqual([])
    expect(await store.preflight({ kind: 'commit', message: 'm' })).toEqual([])
    expect(await store.preflight({ kind: 'fetch' })).toEqual([])
    expect(await store.preflight({ kind: 'push' })).toEqual([])
    expect(api.gitActions.sessionsInFolder).toHaveBeenCalledTimes(4)
    api.gitActions.sessionsInFolder.mockRejectedValue(new Error('weg'))
    expect(await store.preflight({ kind: 'switch', branch: 'x' })).toBeUndefined()
  })
})
