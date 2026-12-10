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
