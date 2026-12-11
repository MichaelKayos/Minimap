import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import WorktreeTop from '@src/renderer/src/components/sessions/WorktreeTop.vue'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { snapshot, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

// Kopf der Worktree-Ansicht: Zustände und nächste Schritte (worktree-management/24).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const PATH = '/repo.worktrees/board-04'

const worktree = (fields: Partial<WorktreeView> = {}): WorktreeView => ({
  path: PATH,
  branch: 'minimap/board/04-karte',
  base: 'main',
  owner: { kind: 'ticket', feature: 'board', number: '04' },
  state: { kind: 'ahead', commits: 3 },
  since: 1,
  ...fields
})

async function top(view: WorktreeView, status = 'ready-for-agent') {
  const { wrapper } = mountWithApp(WorktreeTop, {
    props: { path: PATH, environmentPath: '/repo', counts: [], showCounts: false, statusFilter: undefined },
    api: { host: { id: 'win32' } }
  })
  mounted = wrapper
  useWorktreesStore().worktrees = [view]
  useWorkflowStateStore().snapshot = snapshot({
    tickets: [ticket({ feature: 'board', number: '04', status, path: '.scratch/board/issues/04-karte.md' })]
  })
  await flushPromises()
  return wrapper
}

const buttons = (wrapper: Awaited<ReturnType<typeof top>>) =>
  wrapper.findAll('.list-buttons button').map((button) => button.text())

describe('WorktreeTop: Zustände (worktree-management/24)', () => {
  it('Ticket im Board geschlossen und Commits voraus: „Ticket erledigt · n Commits voraus“, „Zusammenführen …“ hervorgehoben', async () => {
    const wrapper = await top(worktree(), 'resolved')
    expect(wrapper.get('.meta .state').text()).toBe('Ticket erledigt · 3 Commits voraus')
    const merge = wrapper.findAll('.list-buttons button').find((button) => button.text() === 'Zusammenführen …')
    expect(merge?.classes()).toContain('emphasised')
    // Höchstens ein Primärknopf je Ansicht (DESIGN.md): „Neue Session“ kann einer sein.
    expect(merge?.classes()).not.toContain('primary')
  })

  it('Ticket offen: nur „n Commits voraus“, „Zusammenführen …“ wie sonst', async () => {
    const wrapper = await top(worktree())
    expect(wrapper.get('.meta .state').text()).toBe('3 Commits voraus')
    const merge = wrapper.findAll('.list-buttons button').find((button) => button.text() === 'Zusammenführen …')
    expect(merge?.classes()).not.toContain('emphasised')
  })

  it('Basis weitergelaufen: „Basis n neuer“ im Zustand', async () => {
    const wrapper = await top(worktree({ behind: 4 }))
    expect(wrapper.get('.meta .state').text()).toBe('3 Commits voraus · Basis 4 neuer')
  })

  it('fehlt: „Eintrag entfernen …“ im Kopf öffnet die Rückfrage', async () => {
    const wrapper = await top(worktree({ state: { kind: 'missing' } }))
    expect(wrapper.get('.meta .state').text()).toBe('fehlt')
    expect(buttons(wrapper)).toContain('Eintrag entfernen …')
    const remove = wrapper.findAll('.list-buttons button').find((button) => button.text() === 'Eintrag entfernen …')
    await remove!.trigger('click')
    expect(useWorktreesStore().removingEntries).toBe(true)
  })

  it('fehlt mit fremder Sperre: „fehlt · fremd gesperrt“, keine Aktion zum Entfernen', async () => {
    const wrapper = await top(worktree({ state: { kind: 'missing' }, lockedByOther: true }))
    expect(wrapper.get('.meta .state').text()).toBe('fehlt · fremd gesperrt')
    expect(buttons(wrapper)).not.toContain('Eintrag entfernen …')
  })

  it('vorhanden: kein „Eintrag entfernen …“', async () => {
    const wrapper = await top(worktree({ state: { kind: 'clean' } }))
    expect(buttons(wrapper)).not.toContain('Eintrag entfernen …')
  })
})
