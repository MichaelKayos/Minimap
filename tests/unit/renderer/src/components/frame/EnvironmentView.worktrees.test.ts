import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, type PropType } from 'vue'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Environment } from '@src/shared/environment'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { Session } from '@src/shared/session'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useShellsStore, type ShellEntry } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { sid } from '@tests/fakes/session-id'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
import { defaultConfig } from '@src/shared/workflow/config'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

// Die Ansicht eines Worktrees in der Arbeitsfläche (worktree-management/09, Q28, Q29).

// Die Ansicht prüft die Platzierung der Terminals. Happy DOM lädt keine Terminal-Schrift.
vi.mock('@src/renderer/src/composables/use-terminal-font', async () => ({
  terminalFontReady: (await import('vue')).ref(true),
  loadTerminalFont: async () => undefined
}))

vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

/** Die Kachel nur mit Titel; ob sie den Worktree nennt, sagt ein Attribut. */
const TileStub = defineComponent({
  props: {
    session: { type: Object as PropType<Session>, required: true },
    provisional: Boolean,
    withoutWorktree: Boolean
  },
  setup(props) {
    return () =>
      h('article', { 'data-without-worktree': String(props.withoutWorktree) }, [h('h2', props.session.title)])
  }
})

/** Die Seitenleiste meldet den Klick im Reiter „Worktrees“. */
const SidePanelStub = defineComponent({
  emits: ['open-worktree'],
  setup(_props, { expose }) {
    expose({ show: () => Promise.resolve(), focusCurrent: () => Promise.resolve(), reveal: () => {} })
    return () => h('div', { class: 'side-panel-stub' })
  }
})

/** Die Kachel eines Terminals nur mit seiner Nummer. */
const ShellTileStub = defineComponent({
  props: { shell: { type: Object as PropType<ShellEntry>, required: true } },
  setup(props) {
    return () => h('section', { class: 'shell-stub', 'data-id': props.shell.id })
  }
})

const stubs = {
  SessionTile: TileStub,
  ShellTile: ShellTileStub,
  ShellTerminal: true,
  TerminalPane: true,
  FileExplorer: true,
  WorkflowView: true,
  TemplateSplitButton: true,
  SessionPicker: true,
  NewSessionDialog: true,
  EdgeDropZones: true,
  SidePanel: SidePanelStub
}

const environment: Environment = { name: 'demo', path: '/projekte/demo' } as Environment
const board: WorktreeView = {
  path: '/projekte/demo.worktrees/board-12',
  branch: 'minimap/board/12-karte',
  base: 'main',
  owner: { kind: 'ticket', feature: 'board', number: '12' },
  state: { kind: 'ahead', commits: 2 },
  since: 1
}

const inMain = session({ id: 'm', title: 'Im Hauptordner', status: 'running', location: 'background' })
const inBoard = session({
  id: 'w',
  title: 'Im Worktree',
  status: 'needs-you',
  location: 'background',
  worktree: board.path
})
const endedInBoard = session({
  id: 'e',
  title: 'Früher im Worktree',
  status: 'ended',
  location: 'nowhere',
  worktree: board.path
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function view() {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.spyOn(useWorkflowBoardStore(), 'follow').mockImplementation(() => {})
  const { wrapper, api } = mountWithApp(EnvironmentView, {
    props: { environment },
    api: {
      host: { id: 'win32' },
      git: { worktreeDetails: async () => ({ ok: false, reason: 'git' }) },
      sessions: { list: () => Promise.resolve({ revision: 1, sessions: [inMain, inBoard, endedInBoard] }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    pinia,
    stubs,
    attach: true
  })
  mounted = wrapper
  api.emit('git.worktreeSupport', 'git')
  api.emit('git.worktrees', [board])
  api.emit('git.branch', 'main')
  await flushPromises()
  const open = async (path: string | null) => {
    // Wie ein Klick im Reiter „Worktrees“: Die Seitenleiste führt es selbst aus (app-rahmen/51).
    await useSidebarActions().openWorktree(path)
    await flushPromises()
  }
  const visibleTiles = () =>
    wrapper.findAll('.raster > article:not(.filtered-out)').map((tile) => tile.get('h2').text())
  return { wrapper, api, open, visibleTiles }
}

describe('EnvironmentView: Ansicht eines Worktrees (worktree-management/09)', () => {
  it('zeigt nur seine Sessions, Kopf mit Zustand, Besitzer und Branch ← Basis, ohne den Worktree auf der Kachel', async () => {
    const { wrapper, open, visibleTiles } = await view()
    expect(visibleTiles()).toEqual(['Im Worktree', 'Im Hauptordner'])
    await open(board.path)
    expect(useViewStore().view).toEqual({ kind: 'worktree', path: board.path })
    const top = wrapper.get('.worktree-top')
    expect(top.get('h1').text()).toBe('board-12')
    expect(top.get('.meta').text()).toContain('2 Commits voraus')
    expect(top.get('.meta .branch').text()).toBe('minimap/board/12-karte')
    expect(top.get('.meta .base').text()).toBe('main')
    expect(visibleTiles()).toEqual(['Im Worktree'])
    expect(wrapper.get('.raster > article:not(.filtered-out)').attributes('data-without-worktree')).toBe('true')
    // Die anderen Kacheln bleiben im Raster, nur unsichtbar: Ihre Terminals bleiben angehängt.
    expect(wrapper.findAll('.raster > article')).toHaveLength(2)
  })

  it('Aktionen im Kopf: Explorer öffnet den Worktree, Terminal eine Shell darin, im Hauptordner dort (worktree-management/22)', async () => {
    const { wrapper, api, open } = await view()
    await open(board.path)
    api.worktrees.openFolder.mockResolvedValue({ ok: true })
    const buttons = wrapper.findAll('.worktree-top .tools button')
    expect(buttons.map((button) => button.text())).toEqual([
      'Im Explorer öffnen',
      'Im Terminal öffnen',
      'Pfad kopieren',
      'Zusammenführen …',
      // „braucht dich“ hält ihn; gesperrt mit dem Wort, warum (worktree-management/28).
      'Worktree entfernen … · 1 Session läuft'
    ])
    expect(buttons.map((button) => button.attributes('aria-disabled') === 'true')).toEqual([
      false,
      false,
      false,
      false,
      true
    ])
    await buttons[0]!.trigger('click')
    expect(api.worktrees.openFolder).toHaveBeenCalledWith({ path: board.path })
    await buttons[1]!.trigger('click')
    expect(useShellsStore().shells.map(({ worktree }) => worktree)).toEqual([board.path])
    await open(null)
    const terminal = wrapper.findAll('.worktree-top .tools button').find((one) => one.text() === 'Im Terminal öffnen')!
    await terminal.trigger('click')
    expect(useShellsStore().shells[1]).toEqual({ id: '2', state: 'open', connected: false })
  })

  it('„Neues Terminal“ an der Karte startet im Worktree der Ansicht, im Hauptordner dort (worktree-management/22)', async () => {
    const { wrapper, open } = await view()
    await open(board.path)
    await wrapper.get('.raster .new-card .new-terminal').trigger('click')
    await open(null)
    await wrapper.get('.raster .new-card .new-terminal').trigger('click')
    expect(useShellsStore().shells.map(({ worktree }) => worktree)).toEqual([board.path, undefined])
  })

  it('Kürzel und App-Menü starten das Terminal im gezeigten Worktree (worktree-management/22)', async () => {
    const { api, open } = await view()
    await open(board.path)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'T', ctrlKey: true, shiftKey: true, cancelable: true }))
    await open(board.path)
    api.emit('app.commandRequested', 'new-terminal')
    await open(null)
    api.emit('app.commandRequested', 'new-terminal')
    expect(useShellsStore().shells.map(({ worktree }) => worktree)).toEqual([board.path, board.path, undefined])
  })

  it('fehlt der Ordner, fehlt „Im Terminal öffnen“, und „Neues Terminal“ ist gesperrt, auch wenn er erst in der Ansicht verschwindet', async () => {
    const { wrapper, api, open } = await view()
    await open(board.path)
    api.emit('git.worktrees', [{ ...board, state: { kind: 'missing' } }])
    await flushPromises()
    const buttons = wrapper.findAll('.worktree-top .worktree-actions button').map((button) => button.text())
    expect(buttons).toEqual(['Eintrag entfernen …', 'Pfad kopieren'])
    expect(wrapper.get('.raster .new-card .new-terminal').attributes('disabled')).toBeDefined()
  })

  it('„Aufräumen“ im Kopf ist gesperrt und sagt warum, solange ein Terminal im Worktree offen ist; neben der Basis „Worktree entfernen …“ (worktree-management/18, 22, Q39)', async () => {
    const { wrapper, api, open } = await view()
    const merged: WorktreeView = { ...board, path: '/projekte/demo.worktrees/fertig', state: { kind: 'merged' } }
    api.emit('git.worktrees', [board, merged])
    await open(merged.path)
    const buttons = () => wrapper.findAll('.worktree-top .worktree-actions button').map((button) => button.text())
    expect(buttons()).toContain('Aufräumen')
    await wrapper
      .findAll('.worktree-top .worktree-actions button')
      .find((one) => one.text() === 'Im Terminal öffnen')!
      .trigger('click')
    await open(merged.path)
    expect(buttons()).toContain('Aufräumen · 1 Terminal offen')
    const held = wrapper
      .findAll('.worktree-top .worktree-actions button')
      .find((one) => one.text().startsWith('Aufräumen'))!
    expect(held.attributes('aria-disabled')).toBe('true')
    // Der Schritt ist der eine Primärknopf der Ansicht, „Neue Session“ keiner (Q43).
    expect(wrapper.findAll('.primary').map((one) => one.text())).toEqual(['Aufräumen · 1 Terminal offen'])

    // Steht der Hauptordner nicht auf der Basis: zwei Wörter im Kopf, „Worktree entfernen …“ statt „Aufräumen“ (Q39).
    const off: WorktreeView = {
      ...merged,
      path: '/projekte/demo.worktrees/daneben',
      offBase: { mainBranch: 'feature-x' }
    }
    api.emit('git.worktrees', [board, merged, off])
    await open(off.path)
    const top = wrapper.get('.worktree-top')
    expect(top.findAll('.meta .state').map((fact) => fact.text())).toEqual([
      'zusammengeführt in main',
      'Hauptordner auf feature-x'
    ])
    expect(buttons()).not.toContain('Aufräumen')
    expect(buttons()).toContain('Worktree entfernen …')
  })

  it('der Pfad „Alle Sessions › Name“ im Kopf führt über „Alle Sessions“ zurück ins ganze Raster (worktree-management/22)', async () => {
    const { wrapper, open, visibleTiles } = await view()
    await open(board.path)
    const trail = wrapper.get('.worktree-top .trail')
    const parts = () => wrapper.findAll('.worktree-top .trail > *').map((part) => part.text())
    expect(parts()).toEqual(['Alle Sessions', '›', 'board-12'])
    await trail.get('button').trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'grid' })
    expect(visibleTiles()).toEqual(['Im Worktree', 'Im Hauptordner'])
    await open(null)
    expect(parts()).toEqual(['Alle Sessions', '›', 'Hauptordner'])
  })

  it('„Zusammenführen …“ im Kopf öffnet die Auswahl mit der Vorlage „Worktree zusammenführen“ (worktree-management/10)', async () => {
    const { wrapper, open } = await view()
    // Die eingebauten Vorlagen kommen mit der Workflow-Konfiguration.
    useWorkflowStateStore().config = defaultConfig(titles, 'P', 'F', 'B')
    await open(board.path)
    await wrapper
      .findAll('.worktree-top .worktree-actions button')
      .find((one) => one.text() === 'Zusammenführen …')!
      .trigger('click')
    await flushPromises()
    const picker = document.querySelector('dialog[open]')
    expect(picker?.textContent).toContain('Worktree zusammenführen')
    expect((picker?.querySelector('textarea') as HTMLTextAreaElement | null)?.value).toContain(
      'Branch: minimap/board/12-karte'
    )
  })

  it('„Neue Session“ startet mit der gemerkten Wahl im Worktree, nicht im Hauptordner; läuft dort eine, ohne Rückfrage; „Mit Optionen“ mit dem Worktree (ADR 0024, Q28)', async () => {
    const { wrapper, api, open } = await view()
    await open(board.path)
    // „Mit Optionen“ und „Mit Vorlage“ wie im Raster, ohne Schalter: Es ist schon dieser Worktree.
    expect(wrapper.find('.raster .new-card .new-options').exists()).toBe(true)
    expect(wrapper.find('.raster .new-card .worktree-switch').exists()).toBe(false)
    // „Mit Optionen“ öffnet den Dialog mit diesem Worktree (Q28).
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    await wrapper.get('.raster .new-card button.new-options').trigger('click')
    expect(openDialog).toHaveBeenCalledWith({ name: '', prompt: '', worktree: board.path })
    const start = wrapper.get('.raster .new-card .new-session')
    expect(start.text()).toContain('Neue Session')
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValueOnce({ ok: true, sessionId: sid('neu') })
    await start.trigger('click')
    await flushPromises()
    // In board-12 läuft schon eine Session: Der Start geht trotzdem gleich dort los.
    expect(wrapper.find('dialog[open]').exists()).toBe(false)
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: { folder: '', model: 'opus', name: '', prompt: '', worktree: { kind: 'existing', path: board.path } }
      })
    )
    expect(useViewStore().activeTerminal).toBe('neu')
  })

  it('Menü und Kürzel „Neue Session“ starten wie die Karte: im gezeigten Worktree, im Hauptordner ohne', async () => {
    const { wrapper, api, open } = await view()
    api.newSession.choices.mockResolvedValue({ folder: '', model: 'opus' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await open(board.path)
    api.emit('app.commandRequested', 'new-session')
    await flushPromises()
    // In board-12 läuft schon eine Session: wie bei der Karte ohne Rückfrage.
    expect(wrapper.find('dialog[open]').exists()).toBe(false)
    expect(api.newSession.start).toHaveBeenLastCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({ worktree: { kind: 'existing', path: board.path } })
      })
    )

    // Auch mit der Voreinstellung „in einem Worktree“ startet sie im Hauptordner.
    useWorkflowStateStore().config = { ...defaultConfig(titles, 'P', 'F', 'B'), worktreeDefault: true }
    await open(null)
    api.emit('app.commandRequested', 'new-session')
    await flushPromises()
    expect(api.newSession.worktreeForm).not.toHaveBeenCalled()
    // Der gewohnte Schnellstart: ohne Anfrage, also ohne Worktree.
    expect(api.newSession.start).toHaveBeenLastCalledWith({ requestId: expect.any(Number) })
  })

  it('gleich unter dem Kopf das Raster, „braucht dich“ noch vor „Neue Session“, dann die Abschnitte (worktree-management/29)', async () => {
    const { wrapper, api, open } = await view()
    const places = () =>
      wrapper
        .findAll('.raster > :is(article, .new-card):not(.filtered-out)')
        .map((one) => (one.classes('new-card') ? 'Neue Session' : one.get('h2').text()))
    const inView = () => [...wrapper.get('.overview').element.children].map((one) => one.classList[0])
    useSessionFilters().group = 'provider'
    await flushPromises()
    expect(places()[0]).toBe('Neue Session')
    expect(wrapper.find('.overview-filters select').exists()).toBe(true)
    const tiles = wrapper.findAll('.raster > article').map((tile) => tile.element)
    await open(board.path)
    expect(places()).toEqual(['Im Worktree', 'Neue Session'])
    expect(inView()).toEqual(['top', 'raster', 'worktree-details', 'worktree-ended'])
    // Dieselben Kacheln wie im ganzen Raster: Ihre Terminals bleiben angehängt.
    expect(tiles).toHaveLength(2)
    expect(tiles.every((tile) => tile.isConnected)).toBe(true)
    // Ein gesetzter Filter steht weiter als Wort da, ohne „Gruppieren“.
    useSessionFilters().selection.status = ['running']
    await flushPromises()
    expect(wrapper.find('.overview-filters .page-filter').exists()).toBe(true)
    expect(wrapper.find('.overview-filters select').exists()).toBe(false)
    expect(api.settings.set).not.toHaveBeenCalledWith(expect.objectContaining({ key: 'worktreeSections' }))
  })

  it('ohne laufende Session ist die Karte „Neue Session“ nur so hoch wie nötig (worktree-management/29)', async () => {
    const { wrapper, api, open } = await view()
    const empty: WorktreeView = { ...board, path: '/projekte/demo.worktrees/leer', state: { kind: 'clean' } }
    api.emit('git.worktrees', [board, empty])
    await open(board.path)
    expect(wrapper.get('.raster').classes()).not.toContain('empty')
    await open(empty.path)
    expect(wrapper.get('.raster').classes()).toContain('empty')
  })

  it('leer aufgeklappt gilt nur bis zum nächsten Worktree (worktree-management/29, Q51)', async () => {
    const { wrapper, api, open } = await view()
    const other: WorktreeView = { ...board, path: '/projekte/demo.worktrees/andere' }
    api.emit('git.worktrees', [board, other])
    const nothing = { head: null, locked: false, ahead: 0, behind: 0, fileCount: 0 }
    api.git.worktreeDetails.mockResolvedValue({ ok: true, ...nothing, commits: [], files: [], uncommitted: [] })
    await open(board.path)
    const commits = () => wrapper.get('.worktree-commits .section-toggle')
    await commits().trigger('click')
    expect(commits().attributes('aria-expanded')).toBe('true')
    await open(other.path)
    expect(commits().attributes('aria-expanded')).toBe('false')
  })

  it('die beendeten Sessions des Worktrees stehen unter dem Raster und öffnen sich per Klick', async () => {
    const { wrapper, open } = await view()
    await open(board.path)
    const ended = wrapper.get('.worktree-ended')
    expect(ended.get('h2').text()).toBe('1 beendet')
    const row = ended.get('.session-row')
    expect(row.attributes('aria-label')).toBe('Früher im Worktree, beendet')
  })

  it('der Hauptordner: seine Sessions, sein Branch, die gewohnte Karte, ohne „Zusammenführen …“; „Zurück zum Raster“ führt zu allen Sessions (Q29)', async () => {
    const { wrapper, api, open, visibleTiles } = await view()
    await open(null)
    const top = wrapper.get('.worktree-top')
    expect(top.get('h1').text()).toBe('Hauptordner')
    expect(top.findAll('.meta > :not(.separator)').map((part) => part.text())).toEqual(['main', 'Basis von 1 Worktree'])
    expect(top.find('.button.primary').exists()).toBe(false)
    expect(top.findAll('.tools button').map((button) => button.text())).toEqual([
      'Im Explorer öffnen',
      'Im Terminal öffnen',
      'Pfad kopieren'
    ])
    expect(visibleTiles()).toEqual(['Im Hauptordner'])
    expect(wrapper.find('.raster .new-card .new-options').exists()).toBe(true)
    // Wie in der Ansicht eines Worktrees ohne Schalter: Hier startet alles im Hauptordner.
    expect(wrapper.find('.raster .new-card .worktree-switch').exists()).toBe(false)
    api.emit('app.commandRequested', 'go-backToGrid')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'grid' })
    expect(wrapper.find('.worktree-top').exists()).toBe(false)
    expect(visibleTiles()).toEqual(['Im Worktree', 'Im Hauptordner'])
    expect(wrapper.find('.raster .new-card .worktree-switch').exists()).toBe(true)
  })

  it('verschwindet der Worktree, zeigt sie wieder alle Sessions', async () => {
    const { api, open } = await view()
    await open(board.path)
    api.emit('git.worktrees', [])
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'grid' })
    expect(useWorktreesStore().worktrees).toEqual([])
  })
})

describe('EnvironmentView: Terminals in der Ansicht eines Worktrees', () => {
  it('zeigt nur die Terminals, die im gezeigten Ordner starten; die anderen bleiben unsichtbar im Raster', async () => {
    const { wrapper, api, open } = await view()
    // Pfade wie unter Windows, dem System dieses Fensters (`host.id`).
    const karte: WorktreeView = { ...board, path: 'C:\\p\\demo.worktrees\\karte' }
    api.emit('git.worktrees', [board, karte])
    useShellsStore().$patch({
      shells: [
        { id: 't1', state: 'open', connected: true, folder: 'C:\\p\\demo' },
        { id: 't2', state: 'open', connected: true, folder: 'C:\\p\\demo.worktrees\\karte\\src' },
        { id: 't3', state: 'open', connected: false }
      ]
    })
    await flushPromises()
    const visibleShells = () =>
      wrapper.findAll('.raster > section.shell-stub:not(.filtered-out)').map((tile) => tile.attributes('data-id'))
    expect(visibleShells()).toEqual(['t1', 't2', 't3'])
    await open(karte.path)
    expect(visibleShells()).toEqual(['t2'])
    await open(null)
    expect(visibleShells()).toEqual(['t1', 't3'])
    expect(wrapper.findAll('.raster > section.shell-stub')).toHaveLength(3)
  })
})
