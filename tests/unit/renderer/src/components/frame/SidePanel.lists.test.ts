import { config } from '../workflow/workflow-fixture'
import { useGuideStore } from '@src/renderer/src/stores/guide'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { feature, session, snapshot, ticket } from '@tests/unit/builders'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import { workspaceShapes } from '@src/renderer/src/frame/workspace-switcher'
import { settingDefaults } from '@src/shared/settings'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import type { SessionId } from '@src/shared/brands'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.replaceChildren()
})

async function panel(area: RibbonArea, language: 'de' | 'en' = 'de') {
  const { wrapper } = mountWithApp(SidePanel, {
    props: { environmentName: 'demo', environmentPath: '/projekte/demo' },
    language,
    attach: true,
    api: {
      settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { '/projekte/demo': area } }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  useSettingsStore().follow()
  await flushPromises()
  return wrapper
}

type Panel = Awaited<ReturnType<typeof panel>>
const rowsOf = (wrapper: Panel, area: RibbonArea) => wrapper.findAll(`#sidebar-panel-${area} li[data-key]`)
const savedView = { id: '00000000-0000-4000-8000-000000000004', name: 'Umsetzung', layout: workspaceShapes[1].layout }
const key = (event: string, target: Element) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: event, bubbles: true, cancelable: true }))

/** Zwei Sessions und eine Datei im Workspace-Tab, danach das Raster: Der Workspace-Tab bleibt dahinter. */
async function arrangement() {
  useSessionsStore().sessions = [
    session({ id: 'a', title: 'Spec schreiben', status: 'needs-you' }),
    session({ id: 'b', title: 'Tests', status: 'ended' })
  ]
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewOpen = useViewOpenStore()
  // Im Workspace-Tab (app-rahmen/92): Im losen Tab ersetzte jede Öffnung die vorige.
  await viewTabs.showWorkspace()
  await viewOpen.open({ kind: 'session', id: 'a' as SessionId, reading: false })
  await viewOpen.open({ kind: 'session', id: 'b' as SessionId, reading: false })
  await viewOpen.open({ kind: 'file', path: 'docs/plan.md' })
  await view.navigate({ type: 'grid' })
  await flushPromises()
  return view
}

describe('Seitenleiste Workspace: die Workspaces und die Felder des aktiven (app-rahmen/70, 93)', () => {
  const titles = (wrapper: Panel) => rowsOf(wrapper, 'workspace').map((row) => row.get('.title').text())
  const row = (wrapper: Panel, title: string) =>
    rowsOf(wrapper, 'workspace').find((item) => item.get('.title').text() === title)!

  /** Die Bibliothek mit einer gespeicherten Ansicht; der Wechsel geht an `openView`. */
  function library() {
    const store = useWorkspaceLibraryStore()
    store.ready = true
    store.views = [savedView]
    const openView = vi.spyOn(store, 'openView').mockResolvedValue({ ok: true })
    return { store, openView }
  }

  it('der unbenannte Workspace-Tab mit „offen“ und der Zahl seiner Felder, darunter eingerückt je Feld Titel und Statuswort', async () => {
    const wrapper = await panel('workspace')
    await arrangement()
    library()
    await flushPromises()
    expect(titles(wrapper)).toEqual(['Workspace', 'Spec schreiben', 'Tests', 'plan.md', 'Umsetzung'])
    const rows = rowsOf(wrapper, 'workspace')
    // Das Raster steht im Hauptbereich: Der Workspace-Tab ist dahinter offen, aber nicht vorn.
    expect(rows[0]!.get('.meta').text()).toBe('offen · 3 Felder')
    expect(rows[0]!.attributes('aria-current')).toBeUndefined()
    expect(rows[1]!.get('.meta').text()).toBe('braucht dich')
    expect(rows[1]!.get('.meta').classes()).toContain('status-needs-you')
    expect(rows[2]!.get('.meta').text()).toBe('beendet')
    expect(rows[2]!.get('.meta').classes()).toEqual(['meta'])
    expect(rows[3]!.find('.meta').exists()).toBe(false)
    expect(rows.slice(1, 4).map((item) => item.attributes('style'))).toEqual(Array(3).fill('--depth: 1;'))
    expect(rows[4]!.attributes('style')).toBeUndefined()
    // Vorleser hören Titel und Statuswort.
    expect(rows.slice(1, 4).map((item) => item.attributes('aria-label'))).toEqual([
      'Spec schreiben, braucht dich',
      'Tests, beendet',
      'plan.md'
    ])
    expect(wrapper.get('#sidebar-panel-workspace ul').attributes('aria-label')).toBe('Workspaces')
  })

  it('ein Klick macht das Feld aktiv und zeigt die behaltene Anordnung', async () => {
    const wrapper = await panel('workspace')
    const view = await arrangement()
    expect(view.view.kind).toBe('grid')
    const second = row(wrapper, 'Tests')
    await second.trigger('click')
    await flushPromises()
    expect(view.view.kind).toBe('open')
    expect(`pane:${view.activePane}`).toBe(second.attributes('data-key'))
    expect(row(wrapper, 'Workspace').attributes('aria-current')).toBe('true')
  })

  it('Enter macht das Feld mit dem Fokus aktiv', async () => {
    const wrapper = await panel('workspace')
    const view = await arrangement()
    const first = row(wrapper, 'Spec schreiben')
    key('Enter', first.element)
    await flushPromises()
    expect(view.view.kind).toBe('open')
    expect(`pane:${view.activePane}`).toBe(first.attributes('data-key'))
  })

  it('ein Klick auf einen Workspace öffnet ihn wie im Umschalter, einer auf einen unbenannten Tab zeigt ihn', async () => {
    const wrapper = await panel('workspace')
    await arrangement()
    const { store, openView } = library()
    await flushPromises()
    await row(wrapper, 'Umsetzung').trigger('click')
    await flushPromises()
    expect(openView).toHaveBeenCalledExactlyOnceWith(savedView.id)
    await row(wrapper, 'Workspace').trigger('click')
    await flushPromises()
    expect(useViewTabsStore().frontTab?.kind).toBe('workspace')
    expect(openView).toHaveBeenCalledTimes(1)
    // Solange die Bibliothek schreibt, wechselt ein Klick nicht.
    store.pending = true
    await row(wrapper, 'Umsetzung').trigger('click')
    expect(openView).toHaveBeenCalledTimes(1)
  })

  it('offene Workspaces sagen „offen“, auch ein zweiter unbenannter Tab steht als eigene Zeile', async () => {
    const wrapper = await panel('workspace')
    await arrangement()
    library()
    useViewTabsStore().linkTab(useViewTabsStore().arrangementTab!.id, savedView.id)
    await useViewTabsStore().newWorkspaceTab()
    await flushPromises()
    expect(titles(wrapper)[0]).toBe('Workspace 2')
    expect(titles(wrapper).at(-1)).toBe('Umsetzung')
    const saved = row(wrapper, 'Umsetzung')
    expect(saved.get('.meta').text()).toBe('offen')
    expect(saved.attributes('aria-current')).toBeUndefined()
    const fresh = row(wrapper, 'Workspace 2')
    expect(fresh.get('.meta').text()).toBe('offen · 1 Feld')
    expect(fresh.attributes('aria-current')).toBe('true')
  })

  it('eine gespeicherte Ansicht hat ein Kontextmenü, ein unbenannter Tab nicht', async () => {
    const wrapper = await panel('workspace')
    await arrangement()
    library()
    await flushPromises()
    await row(wrapper, 'Workspace').trigger('contextmenu')
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    await row(wrapper, 'Umsetzung').trigger('contextmenu')
    expect(wrapper.get('[role="menu"]').attributes('aria-label')).toContain('Umsetzung')
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      'Umbenennen …',
      'Duplizieren …',
      'Löschen …'
    ])
  })

  it('Esc schließt das Kontextmenü und gibt den Fokus an die Zeile zurück, ein Klick daneben nicht', async () => {
    const wrapper = await panel('workspace')
    library()
    await flushPromises()
    const saved = row(wrapper, 'Umsetzung')
    await saved.trigger('contextmenu')
    key('Escape', wrapper.get('[role="menu"]').element)
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(saved.element)

    await saved.trigger('contextmenu')
    ;(document.activeElement as HTMLElement | null)?.blur()
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).not.toBe(saved.element)
  })

  it('ohne Workspace-Tab und ohne gespeicherte Ansicht ist die Liste leer; „Aktuelle Anordnung“ gibt es nicht mehr', async () => {
    const wrapper = await panel('workspace')
    expect(titles(wrapper)).toEqual([])
    mounted?.unmount()
    const english = await panel('workspace', 'en')
    await useViewTabsStore().newWorkspaceTab()
    await flushPromises()
    expect(titles(english)).toEqual(['Workspace', 'Empty pane'])
    expect(rowsOf(english, 'workspace')[0]!.get('.meta').text()).toBe('open · 1 pane')
  })
})

describe('Seitenleiste Feature Backlog: die sichtbaren Features (app-rahmen/70)', () => {
  function seed() {
    useSessionsStore().sessions = [session({ id: 's1', status: 'running' }), session({ id: 's2', status: 'needs-you' })]
    useWorkflowStateStore().snapshot = snapshot({
      features: [
        feature({ id: 'alpha', title: 'Alpha' }),
        feature({ id: 'beta', title: 'Beta', path: '.scratch/beta' }),
        feature({ id: 'gamma', title: 'Gamma', path: '.scratch/gamma' }),
        feature({ id: 'alt', title: 'Alt', path: '.scratch/alt', sunset: true })
      ],
      tickets: [
        ticket({ feature: 'alpha', sessions: ['s1'] }),
        ticket({ feature: 'beta', path: '.scratch/beta/issues/01-a.md', sessions: ['s2'] }),
        ticket({ feature: 'beta', path: '.scratch/beta/issues/02-b.md', number: '02' })
      ]
    })
  }

  it('„n läuft“ in Blau oder die Ticketzahl, ohne Amber; Eingestellte fehlen wie im Ribbon', async () => {
    const wrapper = await panel('features')
    seed()
    await flushPromises()
    const rows = rowsOf(wrapper, 'features')
    expect(rows.map((row) => row.get('.title').text())).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(rows.map((row) => row.get('.meta').text())).toEqual(['1 läuft', '2', '0'])
    expect(rows[0]!.get('.meta').classes()).toContain('status-running')
    // Beta hat eine Session, die dich braucht: trotzdem kein Amber, nur die Zahl (Zählregel).
    expect(wrapper.find('#sidebar-panel-features .status-needs-you').exists()).toBe(false)
    expect(rows.map((row) => row.attributes('aria-label'))).toEqual([
      'Alpha, 1 läuft',
      'Beta, 2 Tickets',
      'Gamma, 0 Tickets'
    ])
  })

  it('folgt der Priorität des Feature Backlogs: Epics mit ihren Features, dann die ohne Epic (workflow-board/60)', async () => {
    const wrapper = await panel('features')
    const welt = { id: 'welt', title: 'Welt', description: '', features: ['karte'] }
    useWorkflowStateStore().config = { ...config, epics: [welt], looseFeatures: ['gamma', 'alpha'] }
    useWorkflowStateStore().snapshot = snapshot({
      features: [
        feature({ id: 'alpha', title: 'Alpha' }),
        feature({ id: 'dorf', title: 'Dorf', path: '.scratch/dorf', epic: 'welt' }),
        feature({ id: 'beta', title: 'Beta', path: '.scratch/beta' }),
        feature({ id: 'gamma', title: 'Gamma', path: '.scratch/gamma' }),
        feature({ id: 'karte', title: 'Karte', path: '.scratch/karte', epic: 'welt' })
      ]
    })
    await flushPromises()
    const titles = rowsOf(wrapper, 'features').map((row) => row.get('.title').text())
    expect(titles).toEqual(['Karte', 'Dorf', 'Gamma', 'Alpha', 'Beta'])
  })

  it('ein Klick öffnet das Board; das offene Feature trägt `aria-current`', async () => {
    const wrapper = await panel('features')
    seed()
    await flushPromises()
    await rowsOf(wrapper, 'features')[1]!.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'board', feature: 'beta' })
    const rows = rowsOf(wrapper, 'features')
    expect(rows.map((row) => row.attributes('aria-current'))).toEqual([undefined, 'true', undefined])
    expect(rows[1]!.classes()).toContain('current')
    // Die Tab-Stelle steht auf dem offenen Feature.
    expect(rows.map((row) => row.attributes('tabindex'))).toEqual(['-1', '0', '-1'])
  })

  it('Tastatur: ein Tabstopp, Pfeile, Pos1, Ende, Enter öffnet', async () => {
    const wrapper = await panel('features')
    seed()
    await flushPromises()
    const items = () => rowsOf(wrapper, 'features').map((row) => row.element as HTMLElement)
    expect(items().map((item) => item.tabIndex)).toEqual([0, -1, -1])
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement).toBe(items()[0])
    key('ArrowDown', items()[0]!)
    expect(document.activeElement).toBe(items()[1])
    key('End', items()[1]!)
    expect(document.activeElement).toBe(items()[2])
    key('ArrowDown', items()[2]!)
    expect(document.activeElement).toBe(items()[2])
    key('Home', items()[2]!)
    expect(document.activeElement).toBe(items()[0])
    key('ArrowUp', items()[0]!)
    expect(document.activeElement).toBe(items()[0])
    key('ArrowDown', items()[0]!)
    await flushPromises()
    // Die eine Tab-Stelle folgt dem Fokus.
    expect(items().map((item) => item.tabIndex)).toEqual([-1, 0, -1])
    key('Enter', items()[1]!)
    await flushPromises()
    expect(useWorkflowNavigationStore().showSunset).toBe(false)
    expect(useViewStore().view).toMatchObject({ kind: 'board', feature: 'beta' })
  })

  it('klappt Prüftickets aus, folgt dem ältesten Ticket und behält die Auswahl beim Wechsel', async () => {
    const wrapper = await panel('features')
    const board = useWorkflowStateStore()
    const navigation = useWorkflowNavigationStore()
    const first = ticket({
      path: '.scratch/alpha/issues/01-a.md',
      feature: 'alpha',
      stage: 'verify',
      title: 'Dialog',
      number: '01'
    })
    const next = ticket({
      path: '.scratch/beta/issues/01-b.md',
      feature: 'beta',
      stage: 'verify',
      title: 'Vorschau',
      number: '01'
    })
    board.config = config
    board.snapshot = {
      ...snapshot({ features: [feature(), feature({ id: 'beta', title: 'Beta' })], tickets: [first, next] }),
      reviewSince: { [first.path]: 2000, [next.path]: 1000 }
    }
    navigation.showFeatures()
    await flushPromises()
    const group = wrapper.get('#sidebar-panel-features [data-key="alpha"]')
    key('ArrowRight', group.element)
    await flushPromises()
    expect(group.get('button').attributes('aria-expanded')).toBe('true')
    key('ArrowLeft', group.element)
    await flushPromises()
    expect(group.get('button').attributes('aria-expanded')).toBe('false')
    await group.get('button').trigger('click')
    expect(group.get('button').attributes('aria-expanded')).toBe('true')
    await rowsOf(wrapper, 'features')
      .find((row) => row.attributes('data-key') === first.path)!
      .trigger('click')
    await flushPromises()
    const items = () => wrapper.findAll<HTMLButtonElement>('.review-queue button')
    expect(items().map((row) => row.get('strong').text())).toEqual(['Vorschau', 'Dialog'])
    expect(items()[1]!.attributes('aria-current')).toBe('page')
    expect(wrapper.find('#sidebar-panel-features [data-action="plus"]').exists()).toBe(false)
    const guide = useGuideStore().of(first.path)
    useGuideStore().progress = { path: first.path, verified: 2, total: 3 }
    await flushPromises()
    expect(items()[1]!.text()).toContain('2 von 3 nachgewiesen')
    guide.paused = true
    await flushPromises()
    expect(items()[1]!.text()).toContain('Prüfung pausiert')
    items()[1]!.element.focus()
    key('ArrowUp', items()[1]!.element)
    expect(document.activeElement).toBe(items()[0]!.element)
    await items()[0]!.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'review', path: next.path })
    expect(items()[0]!.attributes('aria-current')).toBe('page')
    board.snapshot = { ...board.snapshot!, tickets: [first, { ...next, status: 'resolved', stage: 'closed' }] }
    await flushPromises()
    expect(wrapper.get('.queue-label').text()).toContain('1')
    expect(wrapper.get('.queue-item[aria-current]').text()).toContain('Abgenommen')
    navigation.showFeatures()
    await flushPromises()
    expect(wrapper.find('.review-queue').exists()).toBe(false)
    expect(wrapper.get('.expand-reviews').attributes('aria-expanded')).toBe('true')
  })

  it('ohne Features ein Wort, kein Hinweissatz; auf Englisch aus dem Katalog', async () => {
    const wrapper = await panel('features')
    useWorkflowStateStore().snapshot = snapshot({ features: [] })
    await flushPromises()
    expect(wrapper.get('#sidebar-panel-features .side-empty').text()).toBe('Keine Features')
    mounted?.unmount()
    const english = await panel('features', 'en')
    useWorkflowStateStore().snapshot = snapshot({ features: [] })
    await flushPromises()
    expect(english.get('#sidebar-panel-features .side-empty').text()).toBe('No features')
  })
})
