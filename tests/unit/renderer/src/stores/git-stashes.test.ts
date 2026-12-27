import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Stash } from '@src/shared/git/stashes'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitStashesStore } from '@src/renderer/src/stores/git-stashes'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

const HASH_A = 'a'.repeat(40)
const HASH_B = 'b'.repeat(40)
const UNTRACKED = 'c'.repeat(40)

const stash = (rest: Partial<Stash> = {}): Stash => ({
  index: 0,
  hash: HASH_A,
  untracked: null,
  branch: 'main',
  message: 'WIP sichern',
  time: 1_700_000_000_000,
  ...rest
})

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.gitBar.stashes.mockResolvedValue({ ok: true, stashes: [] })
  api.gitBar.workingState.mockResolvedValue({
    ok: true,
    head: HASH_A,
    branch: 'main',
    upstream: null,
    changes: []
  })
  api.gitActions.sessionsInFolder.mockResolvedValue([])
  api.gitActions.run.mockResolvedValue({ ok: true })
})

describe('Stashes-Store der Git-Leiste (git-integration/10)', () => {
  it('lädt Stashes, öffnet und schließt Dateien eines Stashes und räumt verschwundene Auswahl auf', async () => {
    const first = stash({ index: 0, hash: HASH_A, untracked: UNTRACKED })
    api.gitBar.stashes.mockResolvedValueOnce({ ok: true, stashes: [first] })
    api.gitBar.stashFiles.mockResolvedValueOnce({
      ok: true,
      files: [{ path: 'a.ts', from: null, change: 'modified', added: 2, deleted: 1, untracked: false }],
      fileCount: 1
    })

    const store = useGitStashesStore()
    await store.load()
    expect(store.read).toEqual({ kind: 'read', stashes: [first] })

    await store.toggleStash(first)
    expect(api.gitBar.stashFiles).toHaveBeenCalledWith({ hash: HASH_A, untracked: UNTRACKED })
    expect(store.selected?.hash).toBe(HASH_A)
    expect(store.selected?.read).toMatchObject({ kind: 'read', files: { fileCount: 1 } })

    // Ein erneutes Laden ohne diesen Stash schließt die Auswahl.
    api.gitBar.stashes.mockResolvedValueOnce({ ok: true, stashes: [stash({ index: 0, hash: HASH_B })] })
    await store.load()
    expect(store.selected).toBeUndefined()
  })

  it('legt einen Stash mit optionaler Nachricht an und lädt Stashes und Änderungen neu', async () => {
    const store = useGitStashesStore()
    const result = await store.create('  Vor Refactor  ')
    expect(result).toEqual({ ok: true })
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'stash-push', message: 'Vor Refactor' }
    })
    await flushPromises()
    expect(api.gitBar.stashes).toHaveBeenCalledTimes(1)
    expect(api.gitBar.workingState).toHaveBeenCalledTimes(1)

    await store.create('   ')
    expect(api.gitActions.run).toHaveBeenLastCalledWith({
      requestId: 2,
      action: { kind: 'stash-push' }
    })
  })

  it('wendet Stash ohne laufende Sessions direkt an; bei Konflikt steht conflict als Ergebnis', async () => {
    const store = useGitStashesStore()
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'conflict', gitMessage: 'CONFLICT in a.ts' })
    const result = await store.apply(stash({ index: 1 }))
    expect(result).toEqual({ ok: false, reason: 'conflict', gitMessage: 'CONFLICT in a.ts' })
    expect(store.outcome).toEqual({ reason: 'conflict', gitMessage: 'CONFLICT in a.ts' })
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'stash-apply', index: 1, hash: HASH_A }
    })
    await flushPromises()
    expect(api.gitBar.workingState).toHaveBeenCalledTimes(1)
  })

  it('überlässt die Rückfrage beim Anwenden dem Hauptprozess (I4)', async () => {
    api.gitActions.sessionsInFolder.mockResolvedValue([{ id: sid('s1'), title: 'Leiste bauen', status: 'running' }])
    const store = useGitStashesStore()
    const dialogs = useDialogsStore()

    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'cancelled' })
    const cancelled = store.apply(stash({ index: 0 }))
    await flushPromises()
    expect(dialogs.question).toBeUndefined()
    expect(await cancelled).toEqual({ ok: false, reason: 'cancelled' })
    expect(api.gitActions.run).toHaveBeenCalledOnce()
    expect(store.outcome).toBeUndefined()
    expect(await store.apply(stash({ index: 0 }))).toEqual({ ok: true })
    expect(api.gitActions.sessionsInFolder).toHaveBeenCalledTimes(2)
    expect(api.gitActions.run).toHaveBeenCalledTimes(2)
    expect(api.gitActions.run).toHaveBeenLastCalledWith({
      requestId: 2,
      action: { kind: 'stash-apply', index: 0, hash: HASH_A }
    })
  })

  it('weist die alte Auswahl zurück und liest danach die Liste neu', async () => {
    const store = useGitStashesStore()
    api.gitBar.stashFiles.mockResolvedValue({ ok: true, files: [], fileCount: 0 })
    await store.toggleStash(stash())
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'refused' })
    await store.apply(stash())
    expect(store.selected).toBeUndefined()
    expect(api.gitBar.stashes).toHaveBeenCalledOnce()
  })

  it('eine verspätete Dateiliste öffnet einen verschobenen Eintrag nicht wieder', async () => {
    const store = useGitStashesStore()
    let resolve!: (value: { ok: true; files: []; fileCount: number }) => void
    api.gitBar.stashFiles.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      })
    )
    const pending = store.toggleStash(stash())
    api.gitBar.stashes.mockResolvedValueOnce({ ok: true, stashes: [stash({ hash: HASH_B }), stash({ index: 1 })] })
    await store.load()
    resolve({ ok: true, files: [], fileCount: 0 })
    await pending
    expect(store.selected).toBeUndefined()
    api.gitBar.stashFiles.mockResolvedValue({ ok: true, files: [], fileCount: 0 })
    await store.toggleStash(stash())
    expect(store.isSelected(stash({ index: 1 }))).toBe(false)
  })
})
