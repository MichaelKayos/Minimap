import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorkContextCheckouts from '@src/renderer/src/components/work-contexts/WorkContextCheckouts.vue'
import type { Assignment } from '@src/shared/work-contexts/assignments'
import { useCheckoutSelectionStore } from '@src/renderer/src/stores/checkout-selection'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useGitBranchStore } from '@src/renderer/src/stores/git-branch'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { mountWithApp } from '@tests/unit/mount'

// Editor eines Arbeitsstands: seine Arbeitskopien (M15, Ticket 75; Clickdummy Weg 02 „Worktrees“).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const ROOT = '/repo'
const TREE = '/repo.worktrees/git-panel'
const OTHER = '/repo.worktrees/fix'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const ids = [
  '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
  '1c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e12',
  '2c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e13'
]
const pair = (checkoutId: string, path: string, status: Assignment['status'] = 'present'): Assignment => ({
  contextId: id,
  checkoutId,
  path,
  title: 'A',
  state: 'active',
  created: 1,
  status,
  here: path === ROOT
})
const tree = (path: string, branch: string) => ({
  path,
  branch,
  base: 'main',
  owner: { kind: 'none' as const },
  state: { kind: 'clean' as const },
  since: 1
})

async function checkouts(
  rows: Assignment[],
  host: 'linux' | 'win32' = 'linux',
  root = ROOT,
  trees = [tree(TREE, 'feature/git-panel'), tree(OTHER, 'fix/kontext')]
) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: root }
  const { wrapper, api } = mountWithApp(WorkContextCheckouts, {
    pinia,
    props: { id },
    api: {
      host: { id: host },
      workContexts: {
        assignments: () => Promise.resolve({ value: rows }),
        assign: () => Promise.resolve({ value: true as const }),
        unassign: () => Promise.resolve({ value: true as const })
      }
    }
  })
  mounted = wrapper
  useWorktreesStore().worktrees = trees
  useGitBranchStore().branch = 'main'
  // Unter Last kommt die Liste später: erst wenn sie steht, prüfen.
  await vi.waitFor(() => expect(wrapper.findAll('.item').length || wrapper.findAll('.empty').length).toBeGreaterThan(0))
  await flushPromises()
  return { wrapper, api }
}

describe('Editor: Arbeitskopien eines Arbeitsstands (Ticket 75)', () => {
  it('zeigt einen Stand ohne Worktree als Wort und ordnet eine Arbeitskopie ausdrücklich zu', async () => {
    const { wrapper, api } = await checkouts([])
    expect(wrapper.get('h2').text()).toBe('Worktrees')
    expect(wrapper.get('.empty').text()).toBe('Keine Arbeitskopie verknüpft')
    expect(wrapper.findAll('option:not([disabled])').map((one) => one.text())).toEqual([
      'main',
      'feature/git-panel',
      'fix/kontext'
    ])
    await wrapper.get('select').setValue(TREE)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.workContexts.assign).toHaveBeenCalledWith({ id, path: TREE })
  })

  it('zeigt mehrere Arbeitskopien mit „Aktuell“ und veraltete Verweise, die nichts öffnen', async () => {
    const { wrapper } = await checkouts([
      pair(ids[0]!, ROOT),
      pair(ids[1]!, TREE),
      pair(ids[2]!, '/repo.worktrees/alt', 'replaced')
    ])
    expect(wrapper.findAll('.item .name').map((one) => one.text())).toEqual(['main', 'feature/git-panel', 'alt'])
    expect(wrapper.findAll('.item .status').map((one) => one.text())).toEqual([
      'Aktuell · Vorhanden',
      'Vorhanden',
      'Ersetzt'
    ])
    expect(wrapper.findAll('.item button.name')).toHaveLength(2)
    // Zur Wahl bleibt nur, was noch nicht zugeordnet ist; der ersetzte Pfad zählt nicht.
    expect(wrapper.findAll('option:not([disabled])').map((one) => one.text())).toEqual(['fix/kontext'])
  })

  it('öffnet die Ansicht des Worktrees als Vorschau, ohne die aktuelle Arbeitskopie zu wechseln', async () => {
    const { wrapper, api } = await checkouts([pair(ids[0]!, ROOT), pair(ids[1]!, TREE)])
    await wrapper.findAll('.item button.name')[1]!.trigger('click')
    await flushPromises()
    const selection = useCheckoutSelectionStore()
    expect(useViewStore().worktree).toEqual({ path: TREE })
    expect(selection.preview).toBe(TREE)
    expect(selection.current).toBe(ROOT)
    expect(api.gitActions.run).not.toHaveBeenCalled()
    await wrapper.findAll('.item button.name')[0]!.trigger('click')
    await flushPromises()
    expect(useViewStore().worktree).toEqual({ path: null })
    expect(selection.preview).toBe(ROOT)
  })

  it('hebt eine Zuordnung auf und meldet einen abgelehnten Versuch als Wort', async () => {
    const { wrapper, api } = await checkouts([pair(ids[1]!, TREE)])
    await wrapper.get('.item .button.quiet').trigger('click')
    await flushPromises()
    expect(api.workContexts.unassign).toHaveBeenCalledWith({ id, checkoutId: ids[1] })
    api.workContexts.assign.mockResolvedValueOnce({ reason: 'relink', cause: 'path-reused' })
    await wrapper.get('select').setValue(OTHER)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Ordner neu zuordnen')
  })

  it('öffnet unter Windows die Ansicht mit Gits Schreibweise, auch wenn der Bestand anders schreibt', async () => {
    const { wrapper } = await checkouts(
      [pair(ids[1]!, 'C:\\Repo.worktrees\\git-panel'), pair(ids[2]!, 'C:\\repo.worktrees\\weg')],
      'win32',
      'C:\\repo',
      [tree('C:/repo.worktrees/git-panel', 'feature/git-panel')]
    )
    expect(wrapper.findAll('.item button.name').map((one) => one.text())).toEqual(['feature/git-panel'])
    await wrapper.get('.item button.name').trigger('click')
    await flushPromises()
    expect(useViewStore().worktree).toEqual({ path: 'C:/repo.worktrees/git-panel' })
  })
})
