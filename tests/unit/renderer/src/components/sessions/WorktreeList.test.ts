import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import WorktreeList from '@src/renderer/src/components/sessions/WorktreeList.vue'
import type { WorktreeState, WorktreeView } from '@src/shared/git/worktrees'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useWorktreePreparationStore } from '@src/renderer/src/stores/worktree-preparation'
import { session, snapshot, ticket } from '@tests/unit/builders'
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

const names = (wrapper: Awaited<ReturnType<typeof list>>['wrapper']) =>
  wrapper.findAll('.worktree-item .name').map((name) => name.text())

describe('Reiter „Worktrees“ (worktree-management/09)', () => {
  it('ohne Git „Kein Git“ statt einer leeren Liste', async () => {
    const { wrapper } = await list({ support: 'none', worktrees: [] })
    expect(wrapper.text()).toBe('Kein Git')
    expect(wrapper.find('[data-worktree-item]').exists()).toBe(false)
  })

  it('ohne Worktrees der Hauptordner und „Keine Worktrees“', async () => {
    const { wrapper } = await list({ worktrees: [] })
    expect(wrapper.get('.caption').text()).toBe('0 Worktrees')
    expect(wrapper.get('.main-row').text()).toContain('Hauptordner')
    expect(wrapper.text()).toContain('Keine Worktrees')
  })

  it('die Zahl ohne den Hauptordner; seine Zeile mit Branch und der Zahl seiner Sessions (Q29)', async () => {
    const { wrapper } = await list()
    expect(wrapper.get('.caption').text()).toBe('3 Worktrees')
    const main = wrapper.get('.main-row')
    expect(main.get('.main-branch').text()).toBe('main')
    expect(main.get('.count').text()).toBe('1')
    expect(main.attributes('aria-label')).toBe('Hauptordner, main, 1 Session')
    expect(main.find('.more').exists()).toBe(false)
  })

  it('neueste zuerst, zusammengeführte unter „Zusammengeführt (n)“', async () => {
    const { wrapper } = await list()
    expect(names(wrapper)).toEqual(['board-12', 'alt', 'fertig'])
    expect(wrapper.get('.section').text()).toBe('Zusammengeführt (1)')
  })

  it('filtert nach Pfad und Branch, auch bei zusammengeführten Worktrees', async () => {
    const { wrapper } = await list({ worktrees: [old, board, { ...done, branch: 'release/stable' }] })
    const search = wrapper.get('input[type="search"]')
    await search.setValue('  REPO.WORKTREES/BOARD-12  ')
    expect(names(wrapper)).toEqual(['board-12'])
    expect(wrapper.get('.caption').text()).toBe('1 Worktree')
    expect(wrapper.find('.section').exists()).toBe(false)

    await search.setValue('stable')
    expect(names(wrapper)).toEqual(['fertig'])
    expect(wrapper.get('.section').text()).toBe('Zusammengeführt (1)')

    await search.setValue('unbekannt')
    expect(wrapper.get('[role="status"]').text()).toBe('Kein Worktree passt zu „unbekannt“.')
    expect(wrapper.find('[data-worktree-item]').exists()).toBe(false)
    await wrapper.get('.empty button').trigger('click')
    expect(names(wrapper)).toEqual(['board-12', 'alt', 'fertig'])
    expect(document.activeElement).toBe(search.element)
  })

  it('je Worktree Zustand · Besitzer und Branch ← Basis', async () => {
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
})

describe('Tastatur im Reiter „Worktrees“', () => {
  it('die Suche verschiebt die Tab-Stelle auf einen sichtbaren Eintrag', async () => {
    const { wrapper } = await list()
    const search = wrapper.get('input[type="search"]')
    await wrapper.get(`[data-path="${old.path}"]`).trigger('focusin')
    await search.setValue('fertig')
    const result = wrapper.get(`[data-path="${done.path}"]`)
    expect(wrapper.findAll('[tabindex="0"]').map((row) => row.element)).toEqual([result.element])
    await search.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(result.element)
    await search.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('open-worktree')).toEqual([[done.path]])
    await search.trigger('keydown', { key: 'Escape' })
    expect(names(wrapper)).toEqual(['board-12', 'alt', 'fertig'])
  })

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
      'Aufräumen',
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
    api.git.openFolder.mockResolvedValue({ ok: true })
    await item('Im Explorer öffnen').trigger('click')
    expect(api.git.openFolder).toHaveBeenCalledWith({ path: old.path })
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

  it('Zusammenführen nicht mehr, wenn zusammengeführt; Terminal bleibt frei', async () => {
    const { item } = await menuOf(done.path)
    expect(item('Im Terminal öffnen').attributes('aria-disabled')).toBeUndefined()
    expect(item('Zusammenführen …').attributes('aria-disabled')).toBe('true')
    expect(item('Pfad kopieren').attributes('aria-disabled')).toBeUndefined()
  })

  it('fehlt der Ordner: „Eintrag entfernen …“ statt „Aufräumen“, Öffnen gesperrt', async () => {
    const gone = worktree('weg', 4, { kind: 'missing' })
    const { wrapper } = await list({ worktrees: [gone] })
    expect(wrapper.get(`[data-path="${gone.path}"] .state`).text()).toBe('fehlt')
    await wrapper.get(`[data-path="${gone.path}"]`).trigger('contextmenu')
    const items = wrapper.findAll('[role="menuitem"]')
    expect(items.map((one) => one.text())).toContain('Eintrag entfernen …')
    expect(items.map((one) => one.text())).not.toContain('Aufräumen')
    expect(items.find((one) => one.text() === 'Im Explorer öffnen')?.attributes('aria-disabled')).toBe('true')
    expect(items.find((one) => one.text() === 'Im Terminal öffnen')?.attributes('aria-disabled')).toBe('true')
  })

  it('fehlt der Ordner eines fremd gesperrten Eintrags: kein „Eintrag entfernen …“, den die Rückfrage nicht entfernt', async () => {
    const held: WorktreeView = { ...worktree('fremd', 4, { kind: 'missing' }), lockedByOther: true }
    const { wrapper } = await list({ worktrees: [held] })
    await wrapper.get(`[data-path="${held.path}"]`).trigger('contextmenu')
    const items = wrapper.findAll('[role="menuitem"]').map((one) => one.text())
    expect(items).toContain('Pfad kopieren')
    expect(items).not.toContain('Eintrag entfernen …')
  })
})

describe('Aufräumen und Eintrag entfernen (worktree-management/11)', () => {
  it('der Knopf „Aufräumen“ steht nur am zusammengeführten ohne laufende Session; er öffnet die Rückfrage', async () => {
    const { wrapper } = await list()
    expect(wrapper.findAll('.offer button').length).toBe(1)
    const offer = wrapper.get(`[data-path="${done.path}"] .offer button`)
    expect(offer.text()).toBe('Aufräumen')
    await offer.trigger('click')
    expect(useWorktreesStore().cleaning).toBe(done.path)
    expect(wrapper.emitted('open-worktree')).toBeUndefined()
  })

  it('im Menü ⋯ dasselbe; arbeitet eine Session darin, gesperrt und sagt es, im Menü wie am Knopf (worktree-management/18)', async () => {
    const { wrapper } = await list()
    await wrapper.get(`[data-path="${done.path}"]`).trigger('contextmenu')
    const cleanUp = () => wrapper.findAll('[role="menuitem"]').find((one) => one.text().startsWith('Aufräumen'))!
    expect(cleanUp().attributes('aria-disabled')).toBeUndefined()
    useSessionsStore().sessions = [...sessions, session({ id: 'f1', status: 'running', worktree: done.path })]
    await flushPromises()
    expect(cleanUp().text()).toBe('Aufräumen · 1 Session läuft')
    expect(cleanUp().attributes('aria-disabled')).toBe('true')
    const offer = wrapper.get(`[data-path="${done.path}"] .offer button`)
    expect(offer.text()).toBe('Aufräumen · 1 Session läuft')
    expect(offer.attributes('disabled')).toBeDefined()
  })

  it('eine freie Session aus „Zusammenführen …“ sperrt nicht: Die Rückfrage beendet sie (Q38)', async () => {
    const { wrapper } = await list()
    useSessionsStore().sessions = [
      ...sessions,
      session({ id: 'f2', status: 'free', location: 'background', worktree: done.path })
    ]
    await flushPromises()
    const offer = wrapper.get(`[data-path="${done.path}"] .offer button`)
    expect(offer.text()).toBe('Aufräumen')
    expect(offer.attributes('disabled')).toBeUndefined()
  })

  it('steht der Hauptordner nicht auf der Basis: Wort statt Knopf, „Worktree entfernen …“ statt „Aufräumen“ (Q39)', async () => {
    const off = { ...worktree('daneben', 6, { kind: 'merged' }), offBase: { mainBranch: 'feature-x' } }
    const { wrapper } = await list({ worktrees: [off] })
    const item = wrapper.get(`[data-path="${off.path}"]`)
    expect(item.get('.state').text()).toBe('zusammengeführt in main · Hauptordner auf feature-x')
    expect(item.find('.offer').exists()).toBe(false)
    await item.trigger('contextmenu')
    const labels = wrapper.findAll('[role="menuitem"]').map((one) => one.text())
    expect(labels).not.toContain('Aufräumen')
    const remove = wrapper.findAll('[role="menuitem"]').find((one) => one.text() === 'Worktree entfernen …')!
    expect(remove.attributes('aria-disabled')).toBeUndefined()
    await remove.trigger('click')
    expect(useWorktreesStore().removingWorktree).toBe(off.path)
  })

  it('ist ein Terminal darin offen, gesperrt mit Wort; ein beendetes zählt nicht (worktree-management/22)', async () => {
    const { wrapper } = await list()
    await wrapper.get(`[data-path="${done.path}"]`).trigger('contextmenu')
    const cleanUp = () => wrapper.findAll('[role="menuitem"]').find((one) => one.text().startsWith('Aufräumen'))!
    useShellsStore().$patch({
      shells: [{ id: 't1', state: 'ended', connected: true, folder: done.path }]
    })
    await flushPromises()
    expect(cleanUp().attributes('aria-disabled')).toBeUndefined()
    useShellsStore().$patch({
      shells: [{ id: 't2', state: 'open', connected: false, worktree: done.path }]
    })
    await flushPromises()
    expect(cleanUp().attributes('aria-disabled')).toBe('true')
    expect(cleanUp().text()).toBe('Aufräumen · 1 Terminal offen')
    expect(wrapper.get(`[data-path="${done.path}"] .offer button`).attributes('disabled')).toBeDefined()
  })

  it('bei „fehlt“ öffnet „Eintrag entfernen …“ die Rückfrage für alle verwaisten Einträge', async () => {
    const gone = worktree('weg', 4, { kind: 'missing' })
    const { wrapper } = await list({ worktrees: [gone] })
    await wrapper.get(`[data-path="${gone.path}"]`).trigger('contextmenu')
    const entry = wrapper.findAll('[role="menuitem"]').find((one) => one.text() === 'Eintrag entfernen …')!
    expect(entry.attributes('aria-disabled')).toBeUndefined()
    await entry.trigger('click')
    expect(useWorktreesStore().removingEntries).toBe(true)
  })

  it('keine Sammelaktion: kein „Alle aufräumen“ (Q31)', async () => {
    const { wrapper } = await list({ worktrees: [done, worktree('auch-fertig', 5, { kind: 'merged' })] })
    expect(wrapper.text()).not.toMatch(/Alle aufräumen/)
    expect(wrapper.findAll('.offer button').length).toBe(2)
  })
})

describe('Zustand im Reiter (worktree-management/24)', () => {
  it('Ticket im Board geschlossen: „Ticket erledigt · n Commits voraus“, dazu „Basis n neuer“', async () => {
    const { wrapper } = await list({ worktrees: [{ ...board, behind: 4 }] })
    useWorkflowStateStore().snapshot = snapshot({
      tickets: [
        ticket({ feature: 'board', number: '12', status: 'resolved', path: '.scratch/board/issues/12-karte.md' })
      ]
    })
    await flushPromises()
    expect(wrapper.get('.worktree-item .state').text()).toBe('Ticket erledigt · 2 Commits voraus · Basis 4 neuer')
  })

  it('fehlt mit fremder Sperre: „fehlt · fremd gesperrt“', async () => {
    const { wrapper } = await list({ worktrees: [{ ...old, state: { kind: 'missing' }, lockedByOther: true }] })
    expect(wrapper.get('.worktree-item .state').text()).toBe('fehlt · fremd gesperrt')
  })
})

describe('„nicht vorbereitet“ im Reiter und „Vorbereiten“ im Menü ⋯ (worktree-management/20)', () => {
  it('der Zustand steht am Eintrag; „Vorbereiten“ öffnet den Dialog für diesen Worktree', async () => {
    const unprepared = { ...old, unprepared: true as const }
    const { wrapper, api } = await list({ worktrees: [unprepared] })
    expect(wrapper.get(`[data-path="${old.path}"]`).text()).toContain('sauber · nicht vorbereitet')
    await wrapper.get(`[data-path="${old.path}"]`).trigger('contextmenu')
    const prepare = wrapper.findAll('[role="menuitem"]').find((one) => one.text() === 'Vorbereiten')!
    expect(prepare.attributes('aria-disabled')).toBeUndefined()
    api.git.prepareWorktree.mockReturnValue(new Promise(() => {}))
    await prepare.trigger('click')
    expect(useWorktreePreparationStore().preparing?.path).toBe(old.path)
  })

  it('vorbereitet: kein „Vorbereiten“', async () => {
    const { wrapper } = await list({ worktrees: [old] })
    await wrapper.get(`[data-path="${old.path}"]`).trigger('contextmenu')
    expect(wrapper.findAll('[role="menuitem"]').map((one) => one.text())).not.toContain('Vorbereiten')
  })
})
