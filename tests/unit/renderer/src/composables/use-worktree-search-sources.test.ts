/** Die Quelle „Worktrees“ der Suche (Kern-Erweiterung Worktrees) führt unter Arbeitsstände (M15, Ticket 74). */
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { useWorktreeSearchSources } from '@src/renderer/src/composables/use-worktree-search-sources'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorktreeGroupStore } from '@src/renderer/src/stores/worktree-group'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import type { Environment } from '@src/shared/environment'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { fakeApi } from '../../../api-module'

describe('useWorktreeSearchSources: Worktrees (suche/03, M15 Ticket 74)', () => {
  it('ein Treffer öffnet die Ansicht und die aufgeklappte Gruppe unter Arbeitsstände mit Fokus auf seiner Zeile (S-05)', async () => {
    setActivePinia(createPinia())
    const api = fakeApi()
    api.app.environment.mockResolvedValue({ path: '/projekte/demo', name: 'demo' } as Environment)
    await useEnvironmentStore().load()
    const worktrees = useWorktreesStore()
    worktrees.support = 'git'
    worktrees.worktrees = [{ path: '/projekte/demo.worktrees/karte', branch: 'karte' } as WorktreeView]
    useWorktreeGroupStore().open = false
    const source = useWorktreeSearchSources().find(({ id }) => id === 'worktrees')!
    const hits = await source.search('karte', new AbortController().signal)
    source.open(
      hits.find(({ id }) => id !== '\0main')!,
      'here'
    )
    await flushPromises()
    expect(useSidebarStore().areaOf('/projekte/demo')).toBe('workContexts')
    expect(useWorktreeGroupStore().open).toBe(true)
    expect(useViewStore().worktree).toEqual({ path: '/projekte/demo.worktrees/karte' })
    // Die Gruppe nimmt den Wunsch an, die Zeile dieses Worktrees zu fokussieren (`WorktreeGroup.vue`).
    expect(useWorktreeGroupStore().focusRequest).toEqual({ path: '/projekte/demo.worktrees/karte' })
  })
})
