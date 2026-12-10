import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useWorktreesStore } from '../../../../../src/renderer/src/stores/worktrees'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Worktrees der Umgebung im Speicher der Oberfläche (worktree-management/08)', () => {
  it('meldet sich einmal an und übernimmt jeden Stand', () => {
    const store = useWorktreesStore()
    store.follow()
    store.follow()
    expect(api.git.watchWorktrees).toHaveBeenCalledTimes(1)
    expect(store.worktrees).toEqual([])

    api.emit('git.worktrees', [
      {
        path: '/repo.worktrees/a',
        branch: 'minimap/a',
        base: 'main',
        owner: { kind: 'feature', feature: 'a' },
        state: null,
        since: 0
      }
    ])
    expect(store.worktrees.map(({ path }) => path)).toEqual(['/repo.worktrees/a'])
  })
})

describe('„Zusammenführen …“ (worktree-management/10)', () => {
  it('ist angeboten und öffnet die Auswahl für den Worktree', () => {
    const store = useWorktreesStore()
    expect(store.offers.merge).toBe(true)
    store.merge('/repo.worktrees/a')
    expect(store.merging).toBe('/repo.worktrees/a')
    store.closeMerge()
    expect(store.merging).toBeUndefined()
  })

  it('schließt die Auswahl und startet im vorhandenen Worktree', async () => {
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
    const store = useWorktreesStore()
    store.merge('/repo.worktrees/a')
    await store.startMerge('Worktree zusammenführen', 'Führe den Worktree a zusammen.')
    expect(store.merging).toBeUndefined()
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: {
          folder: '',
          model: 'opus',
          name: 'Worktree zusammenführen',
          prompt: 'Führe den Worktree a zusammen.',
          worktree: { kind: 'existing', path: '/repo.worktrees/a' }
        }
      })
    )
  })

  it('startet nichts ohne offene Auswahl', async () => {
    const store = useWorktreesStore()
    await store.startMerge('Worktree zusammenführen', 'x')
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
})
