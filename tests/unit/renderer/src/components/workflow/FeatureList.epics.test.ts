import { pullRequests } from '@src/shared/contract/pull-requests'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { defaultConfig } from '@src/shared/workflow/config'
import { settingDefaults } from '@src/shared/settings'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { snapshot } from '@tests/unit/builders'
import { gameEpics, gameFeatures, gameTickets } from '@tests/unit/game-repo.testutil'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowSessionsStore } from '@src/renderer/src/stores/workflow-sessions'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import FeatureList from '@src/renderer/src/components/workflow/FeatureList.vue'
import WorkflowBoard from '@src/renderer/src/components/workflow/WorkflowBoard.vue'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const mounted: VueWrapper[] = []

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

async function mountList(environmentPath: string | undefined = 'C:/a', api: FakeApiOverrides = {}) {
  const result = mountWithApp(FeatureList, { attach: true, props: { environmentPath }, api })
  mounted.push(result.wrapper)
  // Den Einstellungen folgt die App für das ganze Fenster (architecture/100).
  useSettingsStore().follow()
  const workflow = useWorkflowStateStore()
  workflow.config = { ...defaultConfig(titles, 'a', 'b', 'c'), epics: gameEpics }
  workflow.snapshot = snapshot({ features: gameFeatures, tickets: gameTickets })
  useWorkflowNavigationStore().showFeatures()
  await flushPromises()
  return { ...result, workflow }
}

const cards = (wrapper: VueWrapper) => wrapper.findAll('button.epic-card')
const toggle = (wrapper: VueWrapper, section: string) => wrapper.get(`#section-${section} button`)

describe('FeatureList mit Epics: Bedienung', () => {
  it('öffnet das Epic mit einem Klick auf die Karte und zeigt die Seite des Epics', async () => {
    const { wrapper, workflow } = await mountList()
    expect(cards(wrapper)).toHaveLength(8)
    await cards(wrapper)[1]!.trigger('click')
    expect(workflow.epicId).toBe('welt')
    expect(workflow.view).toBe('features')
    expect(wrapper.get('h1').text()).toBe('Welt')
    expect(wrapper.findAll('button.feature-row')).toHaveLength(5)
    expect(wrapper.find('button.epic-card').exists()).toBe(false)
  })

  it('das Epic hat keinen eigenen Weg zurück; die Kopfzeile der Seitenleiste führt nach oben (app-rahmen/66)', async () => {
    const { wrapper, workflow } = await mountList()
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    expect(wrapper.find('button.back').exists()).toBe(false)
    expect(wrapper.find('.back-link').exists()).toBe(false)
    // Der Name „Feature Backlog“ in der Kopfzeile ruft dasselbe wie „Gehe zu“ (`showFeatures`).
    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    expect(workflow.epicId).toBeUndefined()
    expect(wrapper.get('h1').text()).toBe('Feature Backlog')
    expect(cards(wrapper)).toHaveLength(8)
  })

  it('öffnet bei der Suche ein Epic mit Enter, sonst das erste Feature', async () => {
    const { wrapper, workflow } = await mountList()
    const input = wrapper.get('input[type="search"]')
    await input.setValue('steuerung')
    await flushPromises()
    await input.trigger('keydown', { key: 'Enter' })
    expect(workflow.epicId).toBe('steuerung')

    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    await wrapper.get('input[type="search"]').setValue('ideen')
    await wrapper.get('input[type="search"]').trigger('keydown', { key: 'Enter' })
    expect(workflow.view).toBe('board')
    expect(workflow.featureId).toBe('ideen')
  })

  it('klappt die Abschnitte über ihre Überschrift ein, zeigt dann Zahl und Chips und merkt es je Umgebung', async () => {
    const { wrapper, api } = await mountList('C:/a')
    expect(toggle(wrapper, 'epics').attributes('aria-expanded')).toBe('true')
    await toggle(wrapper, 'epics').trigger('click')
    expect(toggle(wrapper, 'epics').attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('#section-body-epics').attributes('hidden')).toBeDefined()
    // Eingeklappt: die Zahl und Chips „braucht dich“ / „läuft“ des Inhalts (hier ohne Sessions keine Chips).
    expect(wrapper.get('#section-epics .count').text()).toBe('8')
    expect(toggle(wrapper, 'loose').attributes('aria-expanded')).toBe('true')

    // Gemerkt im Hauptprozess (user-interface/07): dieselbe Umgebung bleibt neu geöffnet eingeklappt, eine andere beginnt offen.
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'backlogCollapsed', value: { 'C:/a': ['epics'] } })
    const remembered = {
      settings: {
        all: () => Promise.resolve({ ...settingDefaults(), backlogCollapsed: { 'C:/a': ['epics' as const] } })
      }
    }
    mounted.pop()!.unmount()
    const again = await mountList('C:/a', remembered)
    expect(toggle(again.wrapper, 'epics').attributes('aria-expanded')).toBe('false')
    mounted.pop()!.unmount()
    const other = await mountList('C:/b', remembered)
    expect(toggle(other.wrapper, 'epics').attributes('aria-expanded')).toBe('true')

    await toggle(other.wrapper, 'loose').trigger('click')
    await toggle(other.wrapper, 'loose').trigger('click')
    expect(toggle(other.wrapper, 'loose').attributes('aria-expanded')).toBe('true')
  })

  it('zeigt eingeklappt die Chips „braucht dich“ und „läuft“ des Abschnitts', async () => {
    const { wrapper } = await mountList()
    // Ein Ticket mit wartender Session in einem Epic: den Zustand liefert die Sitzungsabfrage des Stores.
    useWorkflowSessionsStore().attentionOf = (id: string) =>
      id === 'gamepad'
        ? { needsYou: 2, running: 0 }
        : id === 'dorf'
          ? { needsYou: 0, running: 1 }
          : { needsYou: 0, running: 0 }
    await toggle(wrapper, 'epics').trigger('click')
    await flushPromises()
    const head = wrapper.get('#section-epics').element.closest('.section-head')!
    expect(head.textContent).toContain('2 brauchen dich')
    expect(head.textContent).toContain('1 läuft')
    // Offen stehen sie nicht in der Überschrift.
    await toggle(wrapper, 'epics').trigger('click')
    expect(wrapper.get('#section-epics').element.closest('.section-head')!.textContent).not.toContain('brauchen dich')
  })
})

describe('Board aus einem Epic', () => {
  function mountBoard() {
    const result = mountWithApp(WorkflowBoard, { attach: true })
    mounted.push(result.wrapper)
    const workflow = useWorkflowStateStore()
    workflow.config = { ...defaultConfig(titles, 'a', 'b', 'c'), epics: gameEpics }
    workflow.snapshot = snapshot({ features: gameFeatures, tickets: gameTickets })
    return { ...result, workflow }
  }

  it('hat keinen eigenen Rückweg, weder ins Epic noch ins Feature Backlog (app-rahmen/66, Entscheidung 17)', async () => {
    const { wrapper } = mountBoard()
    useWorkflowNavigationStore().showEpic('steuerung')
    useWorkflowNavigationStore().showBoard('gamepad')
    await flushPromises()
    // Das Epic bleibt bekannt: Zurück der Titelzeile führt dorthin.
    expect(useWorkflowNavigationStore().backEpic?.id).toBe('steuerung')
    expect(wrapper.find('button.back').exists()).toBe(false)
    expect(wrapper.find('.back-link').exists()).toBe(false)
    expect(wrapper.get('section.board-page').classes()).not.toContain('has-back')

    useWorkflowNavigationStore().showFeatures()
    useWorkflowNavigationStore().showBoard('ideen')
    await flushPromises()
    expect(wrapper.find('.back-link').exists()).toBe(false)
  })
})

it('wählt im Backlog ein ganzes Epic, lässt einzelne Tickets weg und übernimmt spätere Zugänge nicht', async () => {
  const { wrapper, api, workflow } = await mountList()
  api.answer(contract.workContexts.list, () => ({ value: [] }))
  await wrapper.get('[data-work-package]').trigger('click')
  const group = wrapper.get('.package-panel .group')
  const epic = group.get<HTMLInputElement>('label > input')
  await epic.setValue(true)
  const tickets = group.findAll<HTMLInputElement>('details input')
  expect(tickets.length).toBeGreaterThan(1)
  expect(tickets.every((item) => item.element.checked)).toBe(true)
  await tickets[0]!.setValue(false)
  expect(epic.element.indeterminate).toBe(true)
  const first = workflow.tickets[0]!
  workflow.snapshot = snapshot({
    features: gameFeatures,
    tickets: [
      ...gameTickets,
      { ...first, title: 'Später', path: entryPath('.scratch', first.feature, 'issues', '999-neu.md') }
    ]
  })
  await flushPromises()
  expect(wrapper.findAll<HTMLInputElement>('details input').filter((item) => item.element.checked)).toHaveLength(
    tickets.length - 1
  )
})

it('speichert nach fehlgeschlagenem Git-Versuch die Auswahl und öffnet keinen weiteren Stand', async () => {
  const { wrapper, api } = await mountList()
  const id = crypto.randomUUID()
  const projectId = crypto.randomUUID()
  api.answer(contract.workContexts.list, () => ({ value: [] }))
  api.answer(contract.newSession.packageWorktree, () => ({ ok: false }))
  await wrapper.get('[data-work-package]').trigger('click')
  await wrapper.get('.package-panel input[type="text"]').setValue('Ernte')
  await wrapper.get('.package-panel .feature input').setValue(true)
  await wrapper.get('.package-panel .toolbar button:last-child').trigger('click')
  await flushPromises()
  expect(wrapper.get('.package-panel [role="alert"]').text()).toContain('Speichern fehlgeschlagen')
  expect(api.workContexts.create).not.toHaveBeenCalled()
  api.answer(contract.newSession.packageWorktree, () => ({
    ok: true,
    path: '/repo.worktrees/package-ernte',
    branch: 'minimap/package/ernte',
    base: 'main'
  }))
  api.answer(pullRequests.create, (input) => ({
    value: {
      ...input,
      id: 'ernte',
      worktree: '/repo.worktrees/package-ernte',
      favorite: false,
      blockers: [],
      stage: 'ideation',
      platform: null,
      assignees: [],
      closed: false,
      merged: false,
      local: true,
      approval: null,
      notes: []
    }
  }))
  api.answer(contract.workContexts.create, ({ title, entries }) => ({
    value: { id, projectId, title, entries, revision: 1, created: 1, updated: 1, conflicts: [] }
  }))
  api.answer(contract.workContexts.assign, () => ({ value: true }))
  api.answer(contract.workContexts.assignments, () => ({ value: [] }))
  api.answer(contract.workContexts.links, () => ({ value: [] }))
  api.answer(contract.workContexts.link, ({ link }) => ({
    value: { ...link, id: crypto.randomUUID(), here: true, status: 'current', created: 1 }
  }))
  await wrapper.get('.package-panel code + button').trigger('click')
  await flushPromises()
  expect(wrapper.get('.package-panel [role="status"]').text()).toContain('Arbeitspaket gespeichert')
  expect(api.workContexts.create).toHaveBeenCalledTimes(1)
  expect(api.workContexts.link).toHaveBeenCalledTimes(1)
})
