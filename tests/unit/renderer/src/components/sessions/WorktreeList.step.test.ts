import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import WorktreeList from '@src/renderer/src/components/sessions/WorktreeList.vue'
import type { WorktreeState, WorktreeView } from '@src/shared/git/worktrees'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorktreeManagementStore } from '@src/renderer/src/stores/worktree-management'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { session, snapshot, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const worktree = (name: string, state: WorktreeState | null, more: Partial<WorktreeView> = {}): WorktreeView => ({
  path: `/repo.worktrees/${name}`,
  branch: `minimap/${name}`,
  base: 'main',
  owner: { kind: 'none' },
  state,
  since: 1,
  ...more
})

const board = worktree(
  'board-12',
  { kind: 'ahead', commits: 2 },
  { owner: { kind: 'ticket', feature: 'board', number: '12' } }
)
const done = worktree('fertig', { kind: 'merged' })
const gone = worktree('weg', { kind: 'missing' })

/** Der Reiter mit genau einem Worktree; `status`: so steht sein Ticket im Board. */
async function row(one: WorktreeView, options: { sessions?: Session[]; status?: string } = {}) {
  const { wrapper } = mountWithApp(WorktreeList, { attach: true, api: { host: { id: 'win32' } } })
  mounted = wrapper
  const store = useWorktreesStore()
  store.support = 'git'
  store.worktrees = [one]
  useSessionsStore().sessions = options.sessions ?? []
  if (options.status)
    useWorkflowStateStore().snapshot = snapshot({
      tickets: [
        ticket({ feature: 'board', number: '12', status: options.status, path: '.scratch/board/issues/12-karte.md' })
      ]
    })
  await flushPromises()
  const item = wrapper.get('.worktree-item')
  const step = () => item.find('.step')
  return {
    wrapper,
    item,
    step,
    /** Der Schritt als Wort; `undefined`, wenn keiner dran ist. */
    word: () => (step().exists() ? step().text() : undefined),
    facts: () => item.findAll('.state').map((fact) => fact.text()),
    /** Öffnet das Menü ⋯ und gibt seine Einträge. */
    menu: async () => {
      await item.trigger('contextmenu')
      return wrapper.findAll('[role="menuitem"]')
    }
  }
}

describe('Der Schritt in der Zeile (worktree-management/32)', () => {
  it('steht nach Zustand, Besitzer und Branch als Wort, nicht als Knopf, und im zugänglichen Namen', async () => {
    const { item, step, word, menu } = await row({ ...board, behind: 4 }, { status: 'resolved' })
    expect(word()).toBe('Zusammenführen …')
    expect(item.findAll('.line').map((line) => line.classes().at(-1))).toEqual(['facts', 'branch', 'step'])
    expect(step().find('button').exists()).toBe(false)
    expect(step().attributes('tabindex')).toBeUndefined()
    expect(item.attributes('aria-label')).toBe(
      'board-12, 2 Commits voraus · Ticket erledigt · 4 Commits zurück, board #12, minimap/board-12 ← main, Zusammenführen …'
    )
    expect((await menu())[0]!.text()).toBe('Zusammenführen …')
  })

  it('bei offenem Ticket keiner (Q45)', async () => {
    const { item, word } = await row(board, { status: 'ready-for-agent' })
    expect(word()).toBeUndefined()
    expect(item.attributes('aria-label')).toBe(
      'board-12, 2 Commits voraus · Ticket offen, board #12, minimap/board-12 ← main'
    )
  })

  it('ein Klick auf das Wort öffnet die Ansicht wie der Rest der Zeile', async () => {
    const { wrapper, step } = await row(done)
    await step().trigger('click')
    expect(wrapper.emitted('open-worktree')).toEqual([[done.path]])
    expect(useWorktreeManagementStore().cleaning).toBeUndefined()
  })

  it('gesperrt nennt er den Grund, in der Zeile, im Namen und im Menü ⋯ (worktree-management/18)', async () => {
    const running = session({ id: 'f1', status: 'running', worktree: done.path })
    const { item, step, word, menu } = await row(done, { sessions: [running] })
    expect(word()).toBe('Aufräumen · 1 Session läuft')
    expect(step().classes()).toContain('held')
    expect(item.attributes('aria-label')).toMatch(/, Aufräumen · 1 Session läuft$/)
    const first = (await menu())[0]!
    expect(first.text()).toBe('Aufräumen · 1 Session läuft')
    expect(first.attributes('aria-disabled')).toBe('true')
  })
})

describe('Aufräumen und Eintrag entfernen (worktree-management/11)', () => {
  it('zusammengeführt: „Aufräumen“ als Wort ohne Knopf; der erste Eintrag im Menü ⋯ öffnet die Rückfrage', async () => {
    const { wrapper, item, step, word, menu } = await row(done)
    expect(word()).toBe('Aufräumen')
    expect(step().classes()).not.toContain('held')
    expect(item.findAll('button').map((one) => one.attributes('aria-label'))).toEqual(['Aktionen für fertig'])
    const first = (await menu())[0]!
    expect(first.text()).toBe('Aufräumen')
    expect(first.attributes('aria-disabled')).toBeUndefined()
    await first.trigger('click')
    expect(useWorktreeManagementStore().cleaning).toBe(done.path)
    expect(wrapper.emitted('open-worktree')).toBeUndefined()
  })

  it('eine freie Session aus „Zusammenführen …“ sperrt nicht: Die Rückfrage beendet sie (Q38)', async () => {
    const free = session({ id: 'f2', status: 'free', location: 'background', worktree: done.path })
    const { step, word, menu } = await row(done, { sessions: [free] })
    expect(word()).toBe('Aufräumen')
    expect(step().classes()).not.toContain('held')
    expect((await menu())[0]!.attributes('aria-disabled')).toBeUndefined()
  })

  it('ist ein Terminal darin offen, gesperrt mit Wort; ein beendetes zählt nicht (worktree-management/22)', async () => {
    const { wrapper, word, menu } = await row(done)
    useShellsStore().$patch({ shells: [{ id: 't1', state: 'ended', connected: true, folder: done.path }] })
    expect((await menu())[0]!.attributes('aria-disabled')).toBeUndefined()
    useShellsStore().$patch({ shells: [{ id: 't2', state: 'open', connected: false, worktree: done.path }] })
    await flushPromises()
    const first = wrapper.findAll('[role="menuitem"]')[0]!
    expect(first.attributes('aria-disabled')).toBe('true')
    expect(first.text()).toBe('Aufräumen · 1 Terminal offen')
    expect(word()).toBe('Aufräumen · 1 Terminal offen')
  })

  it('steht der Hauptordner nicht auf der Basis: „Worktree entfernen …“ statt „Aufräumen“ (Q39)', async () => {
    const off = worktree('daneben', { kind: 'merged' }, { offBase: { mainBranch: 'feature-x' } })
    const { facts, word, menu } = await row(off)
    expect(facts()).toEqual(['zusammengeführt in main', 'Hauptordner auf feature-x'])
    expect(word()).toBe('Worktree entfernen …')
    const items = await menu()
    expect(items.map((one) => one.text())).not.toContain('Aufräumen')
    expect(items[0]!.text()).toBe('Worktree entfernen …')
    await items[0]!.trigger('click')
    expect(useWorktreeManagementStore().removingWorktree).toBe(off.path)
  })

  it('bei „fehlt“ öffnet „Eintrag entfernen …“ die Rückfrage für alle verwaisten Einträge', async () => {
    const { word, menu } = await row(gone)
    expect(word()).toBe('Eintrag entfernen …')
    const first = (await menu())[0]!
    expect(first.attributes('aria-disabled')).toBeUndefined()
    await first.trigger('click')
    expect(useWorktreeManagementStore().removingEntries).toBe(true)
  })

  it('keine Sammelaktion: kein „Alle aufräumen“ (Q31)', async () => {
    const { wrapper } = await row(done)
    useWorktreesStore().worktrees = [done, worktree('auch-fertig', { kind: 'merged' })]
    await flushPromises()
    expect(wrapper.text()).not.toMatch(/Alle aufräumen/)
    expect(wrapper.findAll('.step').map((one) => one.text())).toEqual(['Aufräumen', 'Aufräumen'])
  })
})

describe('Zustand im Reiter (worktree-management/24, 28)', () => {
  it('jedes Faktenwort einzeln, „n Commits zurück“ statt „Basis n neuer“', async () => {
    const { facts } = await row({ ...board, behind: 4 }, { status: 'resolved' })
    expect(facts()).toEqual(['2 Commits voraus', 'Ticket erledigt', '4 Commits zurück'])
  })

  it('fehlt mit fremder Sperre: „fehlt · fremd gesperrt“, kein Schritt', async () => {
    const { item, facts, word } = await row({ ...gone, lockedByOther: true })
    expect(facts()).toEqual(['fehlt', 'fremd gesperrt'])
    expect(item.findAll('.state.missing').map((one) => one.text())).toEqual(['fehlt'])
    expect(word()).toBeUndefined()
  })

  it('zusammengeführt mit fremder Sperre: das Wort bei den Angaben und als Grund am Schritt', async () => {
    const { facts, word } = await row({ ...done, lockedByOther: true })
    expect(facts()).toEqual(['zusammengeführt', 'fremd gesperrt'])
    expect(word()).toBe('Aufräumen · fremd gesperrt')
  })
})
