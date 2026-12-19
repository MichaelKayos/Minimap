import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeTop from '@src/renderer/src/components/sessions/WorktreeTop.vue'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { Assignment } from '@src/shared/work-contexts/assignments'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useCheckoutSelectionStore } from '@src/renderer/src/stores/checkout-selection'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useViewStore } from '@src/renderer/src/stores/view'
import { mountWithApp } from '@tests/unit/mount'

// Ansicht eines Worktrees: seine Arbeitsstände und „Als Arbeitskopie wählen“ (M15, Ticket 75).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const ROOT = '/repo'
const TREE = '/repo.worktrees/git-panel'
const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const b = '8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22'
const c = '9f666a62-9dc0-41e8-a0e4-6c3b2b4b6f33'
const checkout = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const summary = (id: string, title: string) => ({ id, projectId: checkout, title, revision: 1, created: 1, updated: 1 })
const pair = (contextId: string, title: string, fields: Partial<Assignment> = {}): Assignment => ({
  contextId,
  checkoutId: checkout,
  path: TREE,
  title,
  state: 'active',
  created: 1,
  status: 'present',
  here: false,
  ...fields
})
const worktree = (fields: Partial<WorktreeView> = {}): WorktreeView => ({
  path: TREE,
  branch: 'feature/git-panel',
  base: 'main',
  owner: { kind: 'none' },
  state: { kind: 'clean' },
  since: 1,
  ...fields
})

async function top(rows: Assignment[], path: string | null = TREE, view = worktree()) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: ROOT }
  const { wrapper, api } = mountWithApp(WorktreeTop, {
    pinia,
    props: { path, environmentPath: ROOT },
    api: {
      host: { id: 'linux' },
      workContexts: {
        assignments: () => Promise.resolve({ value: rows }),
        list: () => Promise.resolve({ value: [summary(a, 'A'), summary(b, 'B'), summary(c, 'C')] }),
        assign: () => Promise.resolve({ value: true as const }),
        create: ({ title }) => Promise.resolve({ value: { ...summary(c, title), entries: [], conflicts: [] } }),
        unassign: () => Promise.resolve({ value: true as const })
      }
    }
  })
  mounted = wrapper
  useWorktreesStore().worktrees = [view]
  // Unter Last kommen die Zuordnungen später: erst wenn sie gelesen sind, prüfen.
  await vi.waitFor(() => expect(api.workContexts.assignments).toHaveBeenCalled())
  await flushPromises()
  await flushPromises()
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof top>>['wrapper']
const titles = (wrapper: Wrapper) => wrapper.findAll('.worktree-contexts .name').map((one) => one.text())

describe('Worktree-Ansicht: zugeordnete Arbeitsstände (Ticket 75)', () => {
  it('zeigt mehrere Stände mit Zustand als Wort und öffnet den Editor', async () => {
    const { wrapper } = await top([pair(a, 'A'), pair(b, 'B', { state: 'paused' })])
    expect(wrapper.get('.worktree-contexts h2').text()).toBe('Verknüpfte Arbeitsstände')
    expect(titles(wrapper)).toEqual(['A', 'B'])
    expect(wrapper.findAll('.worktree-contexts .status').map((one) => one.text())).toEqual(['Aktiv', 'Pausiert'])
    await wrapper.get('.worktree-contexts .name').trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'workContext', id: a })
  })

  it('zeigt einen unzugeordneten Worktree als Wort und ordnet ausdrücklich zu', async () => {
    const { wrapper, api } = await top([])
    expect(wrapper.get('.worktree-contexts .empty').text()).toBe('Kein Arbeitsstand zugeordnet')
    await wrapper.get('.worktree-contexts select').setValue(c)
    await wrapper.get('.worktree-contexts form').trigger('submit')
    await flushPromises()
    expect(api.workContexts.assign).toHaveBeenCalledWith({ id: c, path: TREE })
    expect(api.workContexts.assignments).toHaveBeenCalledTimes(2)
  })

  it('legt ohne freie Wahl einen neuen Stand an und ordnet ihn dieser Kopie zu', async () => {
    const { wrapper, api } = await top([pair(a, 'A'), pair(b, 'B'), pair(c, 'C')])
    expect(wrapper.find('.worktree-contexts form').exists()).toBe(false)
    const button = wrapper.findAll('.worktree-contexts button').find((one) => one.text() === 'Neuer Arbeitsstand')
    await button!.trigger('click')
    await wrapper.get('.worktree-contexts dialog input[type="text"]').setValue('D')
    await wrapper.get('.worktree-contexts dialog form').trigger('submit')
    await flushPromises()
    expect(api.workContexts.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'D' }))
    expect(api.workContexts.assign).toHaveBeenCalledWith({ id: c, path: TREE })
    expect(wrapper.find('.worktree-contexts dialog').exists()).toBe(false)
  })

  it('hebt nur die Zuordnung auf; Worktree, Branch und Werkzeuge bleiben', async () => {
    const { wrapper, api } = await top([pair(a, 'A')])
    const tools = wrapper.findAll('.tools button').map((one) => one.text())
    await wrapper.get('.worktree-contexts .button.quiet').trigger('click')
    await flushPromises()
    expect(api.workContexts.unassign).toHaveBeenCalledWith({ id: a, checkoutId: checkout })
    expect(wrapper.findAll('.tools button').map((one) => one.text())).toEqual(tools)
    expect(api.gitActions.run).not.toHaveBeenCalled()
  })

  it('zeigt bei fehlendem Ordner die veralteten Verweise und bietet weder Wahl noch Zuordnen an', async () => {
    const { wrapper } = await top([pair(a, 'A', { status: 'missing' })], TREE, worktree({ state: { kind: 'missing' } }))
    expect(wrapper.get('.worktree-contexts .status').text()).toBe('Aktiv · Fehlt')
    expect(wrapper.find('.worktree-contexts form').exists()).toBe(false)
    expect(
      wrapper
        .findAll('button')
        .find((one) => one.text() === 'Als Arbeitskopie wählen')
        ?.attributes('disabled')
    ).toBe('')
  })

  it('der Hauptordner zeigt seine Stände und wird nie wie ein entfernbarer Worktree behandelt', async () => {
    const { wrapper } = await top([pair(a, 'A', { path: ROOT, here: true })], null)
    expect(titles(wrapper)).toEqual(['A'])
    const words = wrapper.text()
    expect(words).not.toContain('Worktree entfernen')
    expect(words).not.toContain('Aufräumen')
    expect(wrapper.text()).toContain('Aktuelle Arbeitskopie')
  })
})

describe('Vorschau und aktuelle Arbeitskopie getrennt (Ticket 75, D51)', () => {
  it('Ansehen wechselt nichts; erst „Als Arbeitskopie wählen“ macht den Worktree zur aktuellen Kopie', async () => {
    const { wrapper, api } = await top([])
    const selection = useCheckoutSelectionStore()
    expect(selection.current).toBe(ROOT)
    expect(wrapper.text()).not.toContain('Aktuelle Arbeitskopie')
    const choose = wrapper.findAll('button').find((one) => one.text() === 'Als Arbeitskopie wählen')
    await choose!.trigger('click')
    expect(selection.current).toBe(TREE)
    expect(wrapper.text()).toContain('Aktuelle Arbeitskopie')
    // Die Wahl ist nur Zustand des Fensters: kein Git, kein Kontext, keine Session.
    expect(api.gitActions.run).not.toHaveBeenCalled()
    expect(api.workContexts.assign).not.toHaveBeenCalled()
    expect(api.native.start).not.toHaveBeenCalled()
  })

  it('behält die Wahl je Umgebung über einen Projektwechsel', async () => {
    await top([])
    const selection = useCheckoutSelectionStore()
    selection.choose(TREE)
    useEnvironmentStore().environment = { name: 'other', path: '/other' }
    expect(selection.current).toBe('/other')
    useEnvironmentStore().environment = { name: 'repo', path: ROOT }
    expect(selection.current).toBe(TREE)
  })

  it('fällt auf den Hauptordner zurück, wenn der gewählte Worktree fehlt', async () => {
    await top([])
    const selection = useCheckoutSelectionStore()
    selection.choose(TREE)
    expect(selection.current).toBe(TREE)
    useWorktreesStore().worktrees = [worktree({ state: { kind: 'missing' } })]
    await vi.waitFor(() => expect(selection.current).toBe(ROOT))
    useWorktreesStore().worktrees = []
    expect(selection.current).toBe(ROOT)
  })
})
