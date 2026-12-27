import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import WorktreeList from '@src/renderer/src/components/sessions/WorktreeList.vue'
import type { WorktreeState, WorktreeView } from '@src/shared/git/worktrees'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useWorktreePreparationStore } from '@src/renderer/src/stores/worktree-preparation'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function worktree(
  name: string,
  since: number,
  state: WorktreeState | null,
  owner?: WorktreeView['owner']
): WorktreeView {
  return {
    path: `/repo.worktrees/${name}`,
    branch: `minimap/${name}`,
    base: 'main',
    owner: owner ?? { kind: 'none' },
    state,
    since
  }
}

const board = worktree('board-12', 3, { kind: 'ahead', commits: 2 }, { kind: 'ticket', feature: 'board', number: '12' })
const old = worktree('alt', 1, { kind: 'clean' })
const done = worktree('fertig', 2, { kind: 'merged' })

const sessions: Session[] = [
  session({ id: 'm1', title: 'Im Hauptordner', status: 'running' }),
  session({ id: 'b1', title: 'Beendet', status: 'ended', worktree: board.path }),
  session({ id: 'b2', title: 'Läuft', status: 'running', worktree: board.path }),
  session({ id: 'b3', title: 'Wartet', status: 'needs-you', worktree: board.path })
]

async function list(options: { support?: 'git' | 'none'; worktrees?: WorktreeView[] } = {}) {
  const { wrapper, api } = mountWithApp(WorktreeList, { attach: true, api: { host: { id: 'win32' } } })
  mounted = wrapper
  const store = useWorktreesStore()
  store.support = options.support ?? 'git'
  store.worktrees = options.worktrees ?? [old, done, board]
  useSessionsStore().sessions = sessions
  api.emit('git.branch', 'main')
  await flushPromises()
  return { wrapper, api }
}

describe('Reiter „Worktrees“ (worktree-management/09)', () => {
  it('ohne Git „Kein Git“ statt einer leeren Liste', async () => {
    const { wrapper } = await list({ support: 'none', worktrees: [] })
    expect(wrapper.text()).toBe('Kein Git')
    expect(wrapper.find('[data-worktree-item]').exists()).toBe(false)
  })

  it('ohne Worktrees der Hauptordner und „Keine Worktrees“', async () => {
    const { wrapper } = await list({ worktrees: [] })
    // Die Zeile mit der Anzahl entfällt unter der Kopfzeile „Worktrees“ (app-rahmen/66).
    expect(wrapper.find('.caption').exists()).toBe(false)
    expect(wrapper.get('.main-row').text()).toContain('Hauptordner')
    // „Keine Worktrees“ steht neben dem Baum, nicht darin (worktree-management/33).
    expect(wrapper.get('.empty').text()).toBe('Keine Worktrees')
    expect(wrapper.get('[role="tree"]').find('.empty').exists()).toBe(false)
  })

  it('der Hauptordner zählt nicht als Worktree; seine Zeile mit Branch und der Zahl seiner Sessions (Q29); kein Suchfeld (suche/07, Q14, Q27)', async () => {
    const { wrapper } = await list()
    expect(wrapper.findAll('.worktree-item')).toHaveLength(3)
    const main = wrapper.get('.main-row')
    expect(main.get('.main-branch').text()).toBe('main')
    expect(main.get('.count').text()).toBe('1')
    expect(main.attributes('aria-label')).toBe('Hauptordner, main, 1 Session')
    expect(main.find('.more').exists()).toBe(false)
    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('je Worktree dieselben Felder wie im Kopf: Zustand · Besitzer und Branch ← Basis', async () => {
    const { wrapper } = await list()
    const item = wrapper.get(`[data-path="${board.path}"]`)
    expect(item.get('.state').text()).toBe('2 Commits voraus')
    expect(item.get('.owner').text()).toBe('board #12')
    expect(item.get('.branch-name').text()).toBe('minimap/board-12')
    expect(item.get('.base').text()).toBe('← main')
    expect(item.attributes('aria-label')).toBe('board-12, 2 Commits voraus, board #12, minimap/board-12 ← main')
    expect(wrapper.get(`[data-path="${old.path}"] .owner`).text()).toBe('ohne Besitzer')
  })

  it('höchstens zwei Sessions, dringendste zuerst, das Statuswort als Tooltip und im Namen (Q32); „+n“ öffnet die Ansicht', async () => {
    const { wrapper } = await list()
    const item = wrapper.get(`[data-path="${board.path}"]`)
    const rows = item.findAll('.session-row')
    expect(rows.map((row) => row.text())).toEqual(['Wartet', 'Läuft'])
    expect(rows[0]!.attributes('title')).toBe('braucht dich')
    expect(rows[0]!.attributes('aria-label')).toBe('Wartet, braucht dich')
    const more = item.get('.more-sessions')
    expect(more.text()).toBe('+1')
    expect(more.attributes('aria-label')).toBe('1 weitere Session')
    await more.trigger('click')
    expect(wrapper.emitted('open-worktree')).toEqual([[board.path]])
  })

  it('ein Klick öffnet die Ansicht, eine Session-Zeile die Session', async () => {
    const { wrapper } = await list()
    await wrapper.get(`[data-path="${old.path}"]`).trigger('click')
    await wrapper.get('.main-row').trigger('click')
    expect(wrapper.emitted('open-worktree')).toEqual([[old.path], [null]])
    await wrapper.get(`[data-path="${board.path}"] .session-row`).trigger('click')
    expect(wrapper.emitted('open-session')?.[0]?.[0]).toMatchObject({ id: 'b3' })
    expect(wrapper.emitted('open-worktree')).toHaveLength(2)
  })

  it('die offene Ansicht ist markiert und trägt die Tab-Stelle', async () => {
    const { wrapper } = await list()
    await useViewStore().navigate({ type: 'worktree', path: old.path })
    await flushPromises()
    const item = wrapper.get(`[data-path="${old.path}"]`)
    expect(item.classes()).toContain('current')
    expect(item.attributes('aria-current')).toBe('page')
    expect(wrapper.findAll('[tabindex="0"]').map((one) => one.attributes('data-path'))).toEqual([old.path])
  })

  it('auch über dem Diff einer ihrer Dateien bleibt sie markiert, nicht über dem der Git-Leiste', async () => {
    const { wrapper } = await list()
    const view = useViewStore()
    const viewOpen = useViewOpenStore()
    const marked = () => wrapper.findAll('[aria-current="page"]').map((one) => one.attributes('data-path'))
    await view.navigate({ type: 'worktree', path: old.path })
    const target = { worktree: old.path, comparison: { kind: 'uncommitted' as const }, path: 'x.md' }
    await viewOpen.showOverlay({ kind: 'worktreeDiff', target })
    await flushPromises()
    expect(marked()).toEqual([old.path])
    await viewOpen.showOverlay({ kind: 'gitDiff', target: { kind: 'unstaged', path: 'x.md', from: null } })
    await flushPromises()
    expect(marked()).toEqual([])
  })
})

describe('Rollen im Reiter „Worktrees“ (worktree-management/33)', () => {
  it('ein benannter Baum mit den Zeilen als Einträge einer Ebene, „Zusammengeführt (n)“ als benannte Gruppe', async () => {
    const { wrapper } = await list()
    const tree = wrapper.get('[role="tree"]')
    expect(tree.attributes('aria-label')).toBe('Worktrees')
    const rows = tree.findAll('[role="treeitem"]')
    expect(rows.map((row) => row.attributes('aria-label')?.split(',')[0])).toEqual([
      'Hauptordner',
      'board-12',
      'alt',
      'fertig'
    ])
    expect(rows.every((row) => row.attributes('aria-level') === '1')).toBe(true)
    expect(wrapper.findAll('[data-worktree-item]')).toHaveLength(rows.length)
    const group = tree.get('[role="group"]')
    expect(group.findAll('[role="treeitem"]')).toHaveLength(1)
    expect(wrapper.get(`#${group.attributes('aria-labelledby')}`).text()).toBe('Zusammengeführt (1)')
  })

  it('zwischen Baum und Zeile steht nur, was ein Baum enthalten darf', async () => {
    const { wrapper } = await list()
    const tree = wrapper.get('[role="tree"]').element
    const between = [...tree.querySelectorAll('*')].filter((one) => !one.closest('[role="treeitem"]'))
    expect(between.map((one) => one.getAttribute('role'))).toEqual(['none', 'none', 'none', 'group'])
  })
})

describe('Tastatur im Reiter „Worktrees“', () => {
  it('eine Tab-Stelle; ↑/↓, Pos1 und Ende wandern, Enter öffnet', async () => {
    const { wrapper } = await list()
    const focusable = wrapper.findAll('[tabindex="0"]')
    expect(focusable).toHaveLength(1)
    expect(focusable[0]!.classes()).toContain('main-row')
    const main = wrapper.get('.main-row').element as HTMLElement
    main.focus()
    await wrapper.get('.main-row').trigger('keydown', { key: 'ArrowDown' })
    expect((document.activeElement as HTMLElement).dataset['path']).toBe(board.path)
    await wrapper.get(`[data-path="${board.path}"]`).trigger('keydown', { key: 'End' })
    expect((document.activeElement as HTMLElement).dataset['path']).toBe(done.path)
    await wrapper.get(`[data-path="${done.path}"]`).trigger('keydown', { key: 'ArrowDown' })
    expect((document.activeElement as HTMLElement).dataset['path']).toBe(done.path)
    await wrapper.get(`[data-path="${done.path}"]`).trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(main)
    await wrapper.get('.main-row').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('open-worktree')).toEqual([[null]])
    // Wer zuletzt den Fokus hatte, trägt die Tab-Stelle.
    await wrapper.get(`[data-path="${old.path}"]`).trigger('focusin')
    expect(wrapper.findAll('[tabindex="0"]').map((one) => one.attributes('data-path'))).toEqual([old.path])
  })

  it('Umschalt+F10 öffnet das Menü ⋯; der Hauptordner hat keins', async () => {
    const { wrapper } = await list()
    await wrapper.get('.main-row').trigger('keydown', { key: 'F10', shiftKey: true })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    await wrapper.get(`[data-path="${old.path}"]`).trigger('keydown', { key: 'F10', shiftKey: true })
    const menu = wrapper.get('[role="menu"]')
    expect(menu.attributes('aria-label')).toBe('Aktionen für alt')
    expect(menu.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      'Im Explorer öffnen',
      'Im Terminal öffnen',
      'Pfad kopieren',
      'Zusammenführen …',
      'Worktree entfernen …'
    ])
  })
})

describe('Menü ⋯ eines Worktrees (Q30)', () => {
  async function menuOf(path: string) {
    const setup = await list()
    await setup.wrapper.get(`[data-path="${path}"]`).trigger('contextmenu')
    const item = (label: string) => setup.wrapper.findAll('[role="menuitem"]').find((one) => one.text() === label)!
    return { ...setup, item }
  }

  it('Rechtsklick öffnet dasselbe Menü wie ⋯', async () => {
    const { wrapper } = await list()
    await wrapper.get(`[data-path="${old.path}"] .more`).trigger('click')
    const fromButton = wrapper.findAll('[role="menuitem"]').map((one) => one.text())
    expect(wrapper.emitted('open-worktree')).toBeUndefined()
    await wrapper.get(`[data-path="${old.path}"]`).trigger('contextmenu')
    expect(wrapper.findAll('[role="menuitem"]').map((one) => one.text())).toEqual(fromButton)
  })

  it('„Im Explorer öffnen“ öffnet den Worktree im Dateimanager', async () => {
    const { api, item } = await menuOf(old.path)
    api.worktrees.openFolder.mockResolvedValue({ ok: true })
    await item('Im Explorer öffnen').trigger('click')
    expect(api.worktrees.openFolder).toHaveBeenCalledWith({ path: old.path })
  })

  it('„Pfad kopieren“ legt den Pfad in die Zwischenablage', async () => {
    const { api, item } = await menuOf(old.path)
    api.clipboard.writeText.mockResolvedValue({ ok: true })
    await item('Pfad kopieren').trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith(old.path)
  })

  it('„Zusammenführen …“ öffnet die Auswahl der Vorlage für diesen Worktree (worktree-management/10)', async () => {
    const { item } = await menuOf(old.path)
    expect(item('Zusammenführen …').attributes('aria-disabled')).toBeUndefined()
    await item('Zusammenführen …').trigger('click')
    expect(useWorktreesStore().merging).toBe(old.path)
  })

  it('„Im Terminal öffnen“ öffnet eine Shell im Worktree (worktree-management/22)', async () => {
    const { item } = await menuOf(old.path)
    expect(item('Im Terminal öffnen').attributes('aria-disabled')).toBeUndefined()
    await item('Im Terminal öffnen').trigger('click')
    expect(useShellsStore().shells.map(({ worktree }) => worktree)).toEqual([old.path])
  })

  it('fehlt der Ordner: Zustand „fehlt“ und „Eintrag entfernen …“ im Menü', async () => {
    const gone = worktree('weg', 4, { kind: 'missing' })
    const { wrapper } = await list({ worktrees: [gone] })
    expect(wrapper.get(`[data-path="${gone.path}"] .state`).text()).toBe('fehlt')
    await wrapper.get(`[data-path="${gone.path}"]`).trigger('contextmenu')
    const items = wrapper.findAll('[role="menuitem"]')
    expect(items.map((one) => one.text())).toContain('Eintrag entfernen …')
  })
})

describe('„nicht vorbereitet“ im Reiter und „Vorbereiten“ im Menü ⋯ (worktree-management/20)', () => {
  it('der Zustand steht am Eintrag; „Vorbereiten“ öffnet den Dialog für diesen Worktree', async () => {
    const unprepared = { ...old, unprepared: true as const }
    const { wrapper, api } = await list({ worktrees: [unprepared] })
    expect(
      wrapper
        .get(`[data-path="${old.path}"]`)
        .findAll('.state')
        .map((one) => one.text())
    ).toEqual(['sauber', 'nicht vorbereitet'])
    await wrapper.get(`[data-path="${old.path}"]`).trigger('contextmenu')
    const prepare = wrapper.findAll('[role="menuitem"]').find((one) => one.text() === 'Vorbereiten')!
    expect(prepare.attributes('aria-disabled')).toBeUndefined()
    api.git.prepareWorktree.mockReturnValue(new Promise(() => {}))
    await prepare.trigger('click')
    expect(useWorktreePreparationStore().preparing?.path).toBe(old.path)
  })
})
