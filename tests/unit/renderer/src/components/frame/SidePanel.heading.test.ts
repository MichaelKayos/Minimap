import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkspaceSwitcherStore } from '@src/renderer/src/stores/workspace-switcher'
import type { HeadingArea } from '@src/renderer/src/frame/sidebar-heading'
import { heading, panel, region, actionNames, type Panel } from './SidePanel.testutil'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import { workspaceShapes } from '@src/renderer/src/frame/workspace-switcher'
import type { SessionId } from '@src/shared/brands'

const link = (wrapper: Panel, area: HeadingArea) => heading(wrapper, area).get('h2 button.heading-link')

describe('Kopfzeile je Bereich: Name und genau seine Aktionen (app-rahmen/66)', () => {
  it.each([
    ['workspace', 'Workspace', ['Neuer Workspace …']],
    ['sessions', 'Sessions', ['Neue Session mit Optionen …', 'Filtern', 'Alle zuklappen']],
    ['features', 'Feature Backlog', ['Neues Feature …']],
    ['inbox', 'Inbox', []],
    ['workflows', 'Workflows', ['Neuer Workflow']],
    [registeredArea('whiteboards').id, 'Whiteboards', ['Whiteboards und Gruppen suchen', 'Neues Whiteboard …']],
    ['explorer', 'Dateien', ['Alle zuklappen']],
    [registeredArea('studio').id, 'Studio', ['Prototyp hinzufügen']]
  ] as const)('„%s“: h2 „%s“ benennt die Region, Aktionen %j', async (area, name, actions) => {
    const wrapper = await panel(area)
    const h2 = heading(wrapper, area).get('h2')
    expect(h2.text()).toBe(name)
    // Die Region heißt nach dem Namen allein, nicht nach „Zurück zu …“ des Knopfs (app-rahmen/66).
    expect(h2.attributes('id')).toBe(`sidebar-heading-${area}`)
    expect(h2.get(`#sidebar-heading-name-${area}`).text()).toBe(name)
    expect(region(wrapper, area).attributes('role')).toBe('region')
    expect(region(wrapper, area).attributes('aria-labelledby')).toBe(`sidebar-heading-name-${area}`)
    expect(actionNames(wrapper, area)).toEqual(actions)
    for (const button of heading(wrapper, area).findAll('button.icon-button.square')) {
      expect(button.attributes('title')).toContain(button.attributes('aria-label'))
    }
  })

  it('auf Englisch aus demselben Katalog', async () => {
    const wrapper = await panel('sessions', 'en')
    expect(heading(wrapper, 'sessions').get('h2').text()).toBe('Sessions')
    expect(actionNames(wrapper, 'sessions')).toEqual(['New session with options …', 'Filter', 'Collapse all'])
  })

  it.each(['workspace', 'explorer'] as const)('„%s“: der Name bleibt Text', async (area) => {
    const wrapper = await panel(area)
    expect(heading(wrapper, area).find('h2 button').exists()).toBe(false)
  })

  it('keine eigene Kopfzeile mehr in Studio und keine Zeile mit der Anzahl in der Worktree-Liste', async () => {
    const wrapper = await panel(registeredArea('studio').id)
    expect(region(wrapper, registeredArea('studio').id).findAll('h2')).toHaveLength(1)
    expect(wrapper.find('.studio-panel .head').exists()).toBe(false)
    expect(wrapper.find('.worktree-list .caption').exists()).toBe(false)
  })
})

describe('Kopfzeile: die Aktionen öffnen dasselbe wie vorher (app-rahmen/66)', () => {
  it('Workspace: das Plus „Neuer Workspace …“ speichert die Anordnung unter neuem Namen, ohne Anordnung ist es aus', async () => {
    const wrapper = await panel('workspace')
    const library = useWorkspaceLibraryStore()
    library.ready = true
    const plus = heading(wrapper, 'workspace').get('[data-action="plus"]')
    expect(plus.attributes('aria-label')).toBe('Neuer Workspace …')
    expect(plus.attributes('title')).toBe('Neuer Workspace …: vorderen Workspace-Tab unter neuem Namen speichern')
    expect(plus.attributes('aria-haspopup')).toBe('dialog')
    // Den Anker für das Kürzel des Umschalters trägt der aktive Workspace neben dem Namen.
    expect(plus.attributes('data-workspace-side')).toBeUndefined()
    expect(plus.attributes('disabled')).toBeDefined()

    // Eine Datei allein im losen Tab ist keine Anordnung (app-rahmen/92); erst der Workspace-Tab.
    await useViewOpenStore().open({ kind: 'file', path: 'docs/plan.md' })
    await flushPromises()
    expect(plus.attributes('disabled')).toBeDefined()
    await useViewTabsStore().showWorkspace()
    await useViewOpenStore().open({ kind: 'file', path: 'docs/plan.md' })
    await flushPromises()
    expect(plus.attributes('disabled')).toBeUndefined()
    const save = vi.spyOn(library, 'saveView').mockResolvedValue({ ok: true })
    await plus.trigger('click')
    await flushPromises()
    // Gleich der Namensdialog „Als Ansicht speichern“, kein Umschalter dazwischen.
    expect(useWorkspaceSwitcherStore().open).toBe(false)
    const body = new DOMWrapper(document.body)
    expect(body.get('.workspace-name h1').text()).toBe('Als Ansicht speichern')
    await body.get('.workspace-name input').setValue('Umsetzung')
    await body.get('.workspace-name form').trigger('submit')
    await flushPromises()
    expect(save).toHaveBeenCalledWith('Umsetzung', useViewTabsStore().arrangementTab!.id)
    expect(body.find('.workspace-name').exists()).toBe(false)
  })

  it('Workspace: neben dem Namen steht der aktive Workspace mit Chevron und öffnet den Umschalter', async () => {
    const wrapper = await panel('workspace')
    // Auch ohne Workspace-Tab steht ein Name daneben: der Weg zu allen Workspaces (app-rahmen/93).
    expect(heading(wrapper, 'workspace').get('.workspace-trigger .workspace-current').text()).toBe('Workspace')
    await useViewOpenStore().open({ kind: 'file', path: 'docs/plan.md' })
    await flushPromises()
    const trigger = heading(wrapper, 'workspace').get('button.workspace-trigger')
    expect(trigger.get('.workspace-current').text()).toBe('Workspace')
    expect(trigger.find('svg').exists()).toBe(true)
    expect(trigger.attributes('aria-label')).toBe('Workspace: Workspace, wechseln')
    expect(trigger.attributes('data-workspace-side')).toBe('')
    // Die Region heißt weiter nur „Workspace“.
    expect(heading(wrapper, 'workspace').get('#sidebar-heading-name-workspace').text()).toBe('Workspace')
    const library = useWorkspaceLibraryStore()
    library.views = [{ id: 'v1', name: 'Umsetzung', layout: workspaceShapes[1].layout }]
    // Der vordere Workspace-Tab gehört zu „Umsetzung“ (app-rahmen/93).
    await useViewTabsStore().newWorkspaceTab()
    useViewTabsStore().linkTab(useViewTabsStore().frontTab!.id, 'v1')
    await flushPromises()
    expect(trigger.get('.workspace-current').text()).toBe('Umsetzung')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    await trigger.trigger('click')
    const switcher = useWorkspaceSwitcherStore()
    expect(switcher.open).toBe(true)
    expect(switcher.anchor).toMatchObject({ align: 'start', origin: trigger.element })
    expect(trigger.attributes('aria-expanded')).toBe('true')
  })

  it('Sessions: das Plus öffnet „Neue Session“ über dem Raster, mit dem Kürzel im Tooltip', async () => {
    const wrapper = await panel('sessions')
    await useViewStore().navigate({ type: 'page', kind: 'inbox' })
    const plus = heading(wrapper, 'sessions').get('[data-action="plus"]')
    expect(plus.attributes('title')).toMatch(/^Neue Session mit Optionen … \(.+\)$/)
    await plus.trigger('click')
    await flushPromises()
    expect(useViewStore().view.kind).toBe('grid')
    expect(useDialogsStore().open).toMatchObject({ kind: 'new-session' })
  })

  it('Feature Backlog: das Plus öffnet „Neues Feature“ im Feature Backlog', async () => {
    const wrapper = await panel('features')
    await heading(wrapper, 'features').get('[data-action="plus"]').trigger('click')
    await flushPromises()
    expect(useViewStore().view.kind).toBe('features')
    expect(useWorkflowDialogsStore().current?.kind).toBe('new-feature')
  })

  it('Workflows: das Plus legt einen neuen Workflow an', async () => {
    const wrapper = await panel('workflows')
    await heading(wrapper, 'workflows').get('[data-action="plus"]').trigger('click')
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'workflows', create: true })
  })

  it('Studio: das Plus öffnet das Menü „Prototyp hinzufügen“', async () => {
    const wrapper = await panel(registeredArea('studio').id)
    const plus = heading(wrapper, registeredArea('studio').id).get('[data-action="plus"]')
    expect(plus.attributes('aria-haspopup')).toBe('menu')
    expect(plus.attributes('aria-expanded')).toBe('false')
    expect(plus.attributes('aria-controls')).toBeUndefined()
    await plus.trigger('click')
    await flushPromises()
    const menu = document.querySelector('[role="menu"]')
    expect(menu?.getAttribute('aria-label')).toBe('Prototyp hinzufügen')
    expect(plus.attributes('aria-expanded')).toBe('true')
    expect(plus.attributes('aria-controls')).toBe(menu?.id)
  })

  // Auch aus dem E2E-Fall zu „Alle zuklappen“ im Reiter Dateien (testing/46).
  it('Dateien: „Alle zuklappen“ klappt den Baum des Explorers zu', async () => {
    const wrapper = await panel('explorer')
    const collapse = vi.spyOn(useExplorerStore(), 'collapseAll')
    await heading(wrapper, 'explorer').get('[data-action="collapse"]').trigger('click')
    expect(collapse).toHaveBeenCalledOnce()
  })
})

describe('Kopfzeile: der Name führt zur Übersicht (app-rahmen/66, Entscheidung 12)', () => {
  it('Sessions: im Raster `aria-current`, von einer anderen Seite führt ein Klick ins Raster', async () => {
    const wrapper = await panel('sessions')
    expect(link(wrapper, 'sessions').attributes('aria-current')).toBe('page')
    expect(link(wrapper, 'sessions').find('svg').exists()).toBe(false)
    await useViewStore().navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    expect(link(wrapper, 'sessions').attributes('aria-current')).toBeUndefined()
    await link(wrapper, 'sessions').trigger('click')
    await flushPromises()
    expect(useViewStore().view.kind).toBe('grid')
    expect(link(wrapper, 'sessions').attributes('aria-current')).toBe('page')
  })

  it('Sessions: mit offener Session der Pfeil zurück vor dem Namen, „Zurück zu Sessions“', async () => {
    const wrapper = await panel('sessions')
    await useViewOpenStore().open({ kind: 'session', id: 'a' as SessionId, reading: false })
    await flushPromises()
    const back = link(wrapper, 'sessions')
    expect(back.find('svg').exists()).toBe(true)
    expect(back.text()).toBe('Sessions')
    expect(back.attributes('title')).toBe('Zurück zu Sessions')
    // Der Pfeil steht auch im Namen für Vorleser; die Region heißt weiter nur „Sessions“.
    expect(back.attributes('aria-label')).toBe('Zurück zu Sessions')
    const labelledBy = region(wrapper, 'sessions').attributes('aria-labelledby')!
    expect(wrapper.get(`#${labelledBy}`).text()).toBe('Sessions')
    expect(wrapper.get(`#${labelledBy}`).attributes('aria-label')).toBeUndefined()
    expect(back.attributes('aria-current')).toBeUndefined()
    await back.trigger('click')
    await flushPromises()
    expect(useViewStore().view.kind).toBe('grid')
    expect(link(wrapper, 'sessions').find('svg').exists()).toBe(false)
    expect(link(wrapper, 'sessions').attributes('aria-label')).toBeUndefined()
  })

  it('Feature Backlog: im Board der Pfeil, ein Klick zeigt die Liste der Features', async () => {
    const wrapper = await panel('features')
    const navigation = useWorkflowNavigationStore()
    navigation.showFeatures()
    await flushPromises()
    expect(link(wrapper, 'features').attributes('aria-current')).toBe('page')
    navigation.showBoard('gamepad')
    await flushPromises()
    expect(link(wrapper, 'features').find('svg').exists()).toBe(true)
    expect(link(wrapper, 'features').attributes('title')).toBe('Zurück zu Feature Backlog')
    await link(wrapper, 'features').trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'features' })
    expect(link(wrapper, 'features').attributes('aria-current')).toBe('page')
  })

  it('Workflows: mit offenem Lauf der Pfeil, ein Klick zeigt die Bibliothek', async () => {
    const wrapper = await panel('workflows')
    await useViewStore().navigate({ type: 'workflows', run: 'lauf-1' })
    await flushPromises()
    expect(link(wrapper, 'workflows').find('svg').exists()).toBe(true)
    await link(wrapper, 'workflows').trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'workflows' })
    expect(link(wrapper, 'workflows').attributes('aria-current')).toBe('page')
  })

  it.each([
    ['inbox', 'inbox'],
    [registeredArea('whiteboards').id, 'whiteboards'],
    [registeredArea('studio').id, 'studio']
  ] as const)('„%s“: ein Klick zeigt die Seite, dann `aria-current`, nie ein Pfeil', async (area, kind) => {
    const wrapper = await panel(area)
    expect(link(wrapper, area).attributes('aria-current')).toBeUndefined()
    await link(wrapper, area).trigger('click')
    await flushPromises()
    expect(useViewStore().view.kind).toBe(kind)
    expect(link(wrapper, area).attributes('aria-current')).toBe('page')
    expect(link(wrapper, area).find('svg').exists()).toBe(false)
  })

  it('auf der Übersicht selbst tut ein Klick nichts', async () => {
    const wrapper = await panel('sessions')
    const navigate = vi.spyOn(useViewStore(), 'navigate')
    await link(wrapper, 'sessions').trigger('click')
    expect(navigate).not.toHaveBeenCalled()
  })
})
