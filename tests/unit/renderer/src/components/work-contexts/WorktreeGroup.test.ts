import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { settingDefaults } from '@src/shared/settings'
import type { Language } from '@src/shared/i18n'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { WorkContextSummary } from '@src/shared/work-contexts/model'
import type { SettingValues } from '@src/shared/settings'
import type { Environment } from '@src/shared/environment'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorktreeGroupStore } from '@src/renderer/src/stores/worktree-group'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

// Die Gruppe Worktrees unter Arbeitsstände (M15, D46, Ticket 74; ADR 0032).

const folder = '/projekte/demo'
const board: WorktreeView = {
  path: '/projekte/demo.worktrees/board-12',
  branch: 'minimap/board-12',
  base: 'main',
  owner: { kind: 'ticket', feature: 'board', number: '12' },
  state: { kind: 'ahead', commits: 2 },
  since: 2
}
const done: WorktreeView = { ...board, path: '/projekte/demo.worktrees/fertig', state: { kind: 'merged' }, since: 1 }
const context: WorkContextSummary = {
  id: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11',
  projectId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
  title: 'Git-Leiste',
  revision: 1,
  created: 1,
  updated: 1
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

interface Options {
  area?: SettingValues['sidebarTabs'][string]
  contexts?: WorkContextSummary[]
  support?: 'git' | 'none'
  worktrees?: WorktreeView[]
  language?: Language
}

async function panel({
  area = 'workContexts',
  contexts = [],
  support = 'git',
  worktrees = [board, done],
  language = 'de'
}: Options = {}) {
  const { wrapper, api } = mountWithApp(SidePanel, {
    attach: true,
    language,
    props: { environmentName: 'demo', environmentPath: folder },
    api: {
      host: { id: 'win32' },
      app: { environment: () => Promise.resolve({ path: folder, name: 'demo' } as Environment) },
      settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { [folder]: area } }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) },
      workContexts: { list: () => Promise.resolve({ value: contexts }) }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  useSettingsStore().follow()
  await useEnvironmentStore().load()
  const store = useWorktreesStore()
  store.support = support
  store.worktrees = worktrees
  useSessionsStore().sessions = [session({ id: 'b1', title: 'Läuft', status: 'running', worktree: board.path })]
  api.emit('git.branch', 'main')
  await flushPromises()
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof panel>>['wrapper']
const group = (wrapper: Wrapper) => wrapper.get('#sidebar-panel-workContexts #sidebar-panel-worktrees')
const toggle = (wrapper: Wrapper) => group(wrapper).get('button[aria-expanded]')
const rows = (wrapper: Wrapper) =>
  group(wrapper)
    .findAll('[data-worktree-item]')
    .filter((row) => row.isVisible())

describe('Gruppe Worktrees unter Arbeitsstände (M15, Ticket 74)', () => {
  it('ohne Arbeitsstände: Hauptordner und Worktrees bleiben erreichbar, mit Gruppen, Zustandswort, Sessions und Zahl', async () => {
    const { wrapper } = await panel()
    expect(wrapper.get('#sidebar-panel-workContexts').text()).toContain('Noch keine Arbeitsstände')
    expect(group(wrapper).attributes('role')).toBe('region')
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true')
    expect(toggle(wrapper).text()).toBe('Worktrees2')
    expect(group(wrapper).get('.main-row').text()).toContain('Hauptordner')
    expect(group(wrapper).text()).toContain('Zusammengeführt (1)')
    expect(group(wrapper).get('.worktree-item').text()).toContain('board-12')
    expect(group(wrapper).get('.worktree-item').text()).toContain('Läuft')
    expect(rows(wrapper)).toHaveLength(3)
  })

  it('auf Englisch derselbe Kopf unter „Work Contexts“', async () => {
    const { wrapper } = await panel({ language: 'en' })
    expect(wrapper.get('#sidebar-heading-name-workContexts').text()).toBe('Work Contexts')
    expect(toggle(wrapper).text()).toBe('Worktrees2')
    expect(group(wrapper).get('.main-row').text()).toContain('Main folder')
  })

  it('ohne Git: die Stände und „Kein Git“ in der Gruppe, nie eine leere Seite', async () => {
    const { wrapper } = await panel({ contexts: [context], support: 'none', worktrees: [] })
    expect(wrapper.get('.work-context-list li .title').text()).toBe('Git-Leiste')
    expect(group(wrapper).text()).toContain('Kein Git')
    expect(toggle(wrapper).text()).toBe('Worktrees')
    // „Gehe zu › Worktrees“ ohne Zeile: der Fokus auf den Kopf der Gruppe, nicht ins Leere.
    await (wrapper.vm as unknown as { focusCurrent(section?: 'worktrees'): Promise<void> }).focusCurrent('worktrees')
    expect(document.activeElement).toBe(toggle(wrapper).element)
  })

  it('zu- und wieder aufgeklappt; die Suche der Stände verbirgt keinen Worktree', async () => {
    const { wrapper } = await panel({ contexts: [context] })
    await toggle(wrapper).trigger('click')
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('false')
    expect(rows(wrapper)).toHaveLength(0)
    await toggle(wrapper).trigger('click')
    expect(rows(wrapper)).toHaveLength(3)
    await wrapper.get('#sidebar-panel-workContexts input[type="search"]').setValue('xyz')
    expect(wrapper.findAll('.work-context-list li .title')).toHaveLength(0)
    expect(rows(wrapper)).toHaveLength(3)
  })

  it('„Gehe zu › Worktrees“ klappt die Gruppe auf und bringt den Fokus auf ihre Tab-Stelle', async () => {
    const { wrapper } = await panel({ contexts: [context] })
    useWorktreeGroupStore().open = false
    await flushPromises()
    await (wrapper.vm as unknown as { focusCurrent(section?: 'worktrees'): Promise<void> }).focusCurrent('worktrees')
    await flushPromises()
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true')
    expect(document.activeElement?.closest('#sidebar-panel-worktrees')).not.toBeNull()
    expect(document.activeElement?.getAttribute('tabindex')).toBe('0')
  })

  it('ohne Abschnitt geht der Fokus wie bisher in die Liste der Stände', async () => {
    const { wrapper } = await panel({ contexts: [context] })
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement?.closest('#sidebar-panel-worktrees')).toBeNull()
    expect(document.activeElement?.closest('#sidebar-panel-workContexts')).not.toBeNull()
  })

  it('eine Arbeitskopie öffnet ihre Ansicht als aktuelle Zeile; der rechte Bereich behält seinen Inhalt', async () => {
    const { wrapper } = await panel()
    const drawer = useDrawerStore()
    drawer.revealRight()
    drawer.showGit()
    const right = useRightSidebarStore()
    const before = { session: right.sessionId, shell: right.shellId }
    await rows(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(useViewStore().worktree).toEqual({ path: board.path })
    expect(group(wrapper).get('.worktree-item').attributes('aria-current')).toBeDefined()
    expect({ session: right.sessionId, shell: right.shellId }).toEqual(before)
    expect(drawer.rightExpanded).toBe(true)
    expect(drawer.rightContent).toBe('git')
  })

  it('zugeklappt öffnet sich die Gruppe, sobald ein Worktree im Hauptbereich steht', async () => {
    const { wrapper } = await panel()
    await toggle(wrapper).trigger('click')
    await useViewStore().navigate([{ type: 'park' }, { type: 'worktree', path: null }])
    await flushPromises()
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true')
  })

  it('der Worktree-Chip einer Session: Arbeitsstände, Gruppe auf, Seitenleiste aus und seine Zeile im Fokus', async () => {
    const { wrapper } = await panel({ area: 'explorer' })
    useWorktreeGroupStore().open = false
    useSidebarStore().setCollapsed(true)
    useWorktreeGroupStore().focusRow(board.path)
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('workContexts')
    expect(useSidebarStore().collapsed).toBe(false)
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(group(wrapper).get(`[data-path="${board.path}"]`).element)
    expect(useWorktreeGroupStore().focusRequest).toBeUndefined()
  })

  it('ein früherer Weg in den Bereich Worktrees wählt Arbeitsstände und klappt die Gruppe auf', async () => {
    const { wrapper } = await panel({ area: 'explorer' })
    useWorktreeGroupStore().open = false
    useWorktreeGroupStore().reveal()
    await flushPromises()
    expect(useSidebarStore().areaOf(folder)).toBe('workContexts')
    expect(group(wrapper).isVisible()).toBe(true)
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true')
  })
})
