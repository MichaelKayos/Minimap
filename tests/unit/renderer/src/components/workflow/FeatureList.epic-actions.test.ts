import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import { mountWithApp } from '@tests/unit/mount'
import { snapshot } from '@tests/unit/builders'
import { gameEpics, gameFeatures, gameTickets } from '@tests/unit/game-repo.testutil'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import FeatureList from '@src/renderer/src/components/workflow/FeatureList.vue'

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

async function mountList(features = gameFeatures) {
  const result = mountWithApp(FeatureList, { attach: true, props: { environmentPath: 'C:/a' } })
  mounted.push(result.wrapper)
  const workflow = useWorkflowStateStore()
  workflow.config = { ...defaultConfig(titles, 'a', 'b', 'c'), epics: gameEpics }
  workflow.snapshot = snapshot({ features, tickets: gameTickets })
  useWorkflowNavigationStore().showFeatures()
  await flushPromises()
  return { ...result, workflow }
}

const entries = () => [...document.querySelectorAll<HTMLButtonElement>('.context-menu [role="menuitem"]')]
const labels = () => entries().map((entry) => entry.textContent?.trim())
const cards = (wrapper: VueWrapper) => wrapper.findAll('.epic-row')
const more = (wrapper: VueWrapper, index: number) => cards(wrapper)[index]!.get('button.row-more')
const choose = async (label: string) => {
  entries()
    .find((entry) => entry.textContent?.trim() === label)!
    .click()
  await flushPromises()
}

describe('⋯-Menü der Epic-Karte (Entscheidung 18)', () => {
  it('bietet Öffnen, Neue Session, Neues Feature darin, Features zuordnen, Epic bearbeiten und Epic löschen', async () => {
    const { wrapper } = await mountList()
    const button = more(wrapper, 1)
    expect(button.attributes('aria-label')).toBe('Aktionen für Epic Welt')
    expect(button.attributes('aria-haspopup')).toBe('menu')
    await button.trigger('click')
    expect(labels()).toEqual([
      'Öffnen',
      'Neue Session in diesem Epic',
      'Arbeitsstand mit PR anlegen',
      'Neues Feature darin …',
      'Features zuordnen …',
      'Epic bearbeiten …',
      'Epic löschen …',
      // Ordnen (workflow-board/61), mit der Taste daneben.
      'Nach obenAlt+↑',
      'Nach untenAlt+↓'
    ])
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(
      entries()
        .find((entry) => entry.dataset['command'] === 'epic-delete')!
        .classList.contains('danger')
    ).toBe(true)
    // Der ⋯-Knopf liegt neben der Karte, nicht darin.
    expect(button.element.closest('button.epic-card')).toBeNull()
  })

  it('„Neue Session in diesem Epic“ startet eine Session im Epic (workflow-board/57)', async () => {
    const { wrapper } = await mountList()
    const start = vi.spyOn(useWorkflowBoardStore(), 'startEpicSession').mockResolvedValue()
    await more(wrapper, 1).trigger('click')
    await choose('Neue Session in diesem Epic')
    expect(start).toHaveBeenCalledWith('welt')
  })

  it('öffnet das Epic, legt darin ein Feature an, ordnet zu, bearbeitet und löscht', async () => {
    const { wrapper, workflow } = await mountList()
    await more(wrapper, 1).trigger('click')
    await choose('Öffnen')
    expect(workflow.epicId).toBe('welt')

    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    await more(wrapper, 1).trigger('click')
    await choose('Neues Feature darin …')
    expect(useWorkflowDialogsStore().current).toEqual({ kind: 'new-feature', epic: 'welt' })
    useWorkflowDialogsStore().close()
    await flushPromises()
    expect(useWorkflowDialogsStore().current).toBeUndefined()

    await more(wrapper, 1).trigger('click')
    await choose('Features zuordnen …')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'assign', id: 'welt' })
    useWorkflowDialogsStore().close()
    await more(wrapper, 1).trigger('click')
    await choose('Epic bearbeiten …')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'edit', id: 'welt' })
    useWorkflowDialogsStore().close()
    await more(wrapper, 1).trigger('click')
    await choose('Epic löschen …')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'delete', id: 'welt' })
  })

  it('bietet einem nicht eingetragenen Epic Öffnen, Neue Session und Eintragen und sagt auf der Karte, wie man es einträgt', async () => {
    const { wrapper } = await mountList()
    const index = cards(wrapper).length - 1
    expect(cards(wrapper)[index]!.text()).toContain('Öffnen, um es einzutragen')
    await more(wrapper, index).trigger('click')
    expect(labels()).toEqual(['Öffnen', 'Neue Session in diesem Epic', 'Arbeitsstand mit PR anlegen', 'Eintragen …'])
    await choose('Eintragen …')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'register', id: 'aussenwelt' })
  })

  it('öffnet sich mit Rechtsklick und Umschalt+F10 auf der Karte; Esc gibt den Fokus zurück', async () => {
    const { wrapper } = await mountList()
    const card = cards(wrapper)[0]!.get('button.epic-card')
    await card.trigger('contextmenu', { clientX: 30, clientY: 30 })
    expect(entries()).toHaveLength(9)
    expect(card.classes()).toContain('menu-open')
    entries()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(entries()).toHaveLength(0)

    ;(card.element as HTMLElement).focus()
    await card.trigger('keydown', { key: 'F10', shiftKey: true })
    expect(entries()).toHaveLength(9)
    entries()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(document.activeElement).toBe(card.element)
  })

  it('fällt ohne gelesene Konfiguration auf die flache Liste zurück', async () => {
    const { wrapper, workflow } = await mountList()
    await more(wrapper, 1).trigger('click')
    expect(
      entries()
        .slice(1)
        .every((entry) => entry.getAttribute('aria-disabled') === null)
    ).toBe(true)
    entries()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    workflow.config = undefined
    await flushPromises()
    // Ohne Konfiguration gibt es keine Epics: Die Übersicht fällt auf die flache Liste zurück.
    expect(wrapper.findAll('.epic-row')).toHaveLength(0)
  })
})

describe('Seite eines Epics: Aktionen', () => {
  it('hat neben „Neues Feature“ immer „Features zuordnen …“ und einen Stift für „Epic bearbeiten“', async () => {
    const { wrapper } = await mountList()
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    expect(wrapper.findAll('header .actions button').map((button) => button.text())).toEqual([
      'Features zuordnen …',
      'Neues Feature'
    ])
    const edit = wrapper.get('button.icon-button.edit')
    expect(edit.attributes('aria-label')).toBe('Epic bearbeiten')

    await wrapper.findAll('header .actions button')[1]!.trigger('click')
    // Im geöffneten Epic ist es bei „Neues Feature“ vorbelegt.
    expect(useWorkflowDialogsStore().current).toEqual({ kind: 'new-feature', epic: 'welt' })
    // Ein Dialog sperrt den nächsten; im Test schließt ihn niemand.
    useWorkflowDialogsStore().close()
    await wrapper.findAll('header .actions button')[0]!.trigger('click')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'assign', id: 'welt' })
    useWorkflowDialogsStore().close()
    await edit.trigger('click')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'edit', id: 'welt' })
  })

  it('bietet im leeren Epic „Neues Feature“ und „Bestehende Features zuordnen …“', async () => {
    const { wrapper } = await mountList()
    useWorkflowNavigationStore().showEpic('spaeter')
    await flushPromises()
    expect(wrapper.get('.empty p').text()).toBe('Noch keine Features in diesem Epic.')
    const buttons = wrapper.findAll('.empty-actions button')
    expect(buttons.map((button) => button.text())).toEqual(['Neues Feature', 'Bestehende Features zuordnen …'])
    await buttons[0]!.trigger('click')
    expect(useWorkflowDialogsStore().current).toEqual({ kind: 'new-feature', epic: 'spaeter' })
    useWorkflowDialogsStore().close()
    await buttons[1]!.trigger('click')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'assign', id: 'spaeter' })
  })

  it('bietet einem nicht eingetragenen Epic „Eintragen …“, aber keinen Stift', async () => {
    const { wrapper } = await mountList()
    useWorkflowNavigationStore().showEpic('aussenwelt')
    await flushPromises()
    expect(wrapper.findAll('header .actions button').map((button) => button.text())).toEqual([
      'Eintragen …',
      'Features zuordnen …',
      'Neues Feature'
    ])
    expect(wrapper.find('button.icon-button.edit').exists()).toBe(false)
    await wrapper.findAll('header .actions button')[0]!.trigger('click')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'register', id: 'aussenwelt' })
  })
})

describe('Menü der Feature-Karte: Epic', () => {
  const featureMore = (wrapper: VueWrapper, title: string) =>
    wrapper.get(`button.row-more[aria-label="Aktionen für ${title}"]`)

  it('hat „Epic …“, das den Auswahldialog für dieses Feature öffnet', async () => {
    const { wrapper } = await mountList()
    await featureMore(wrapper, 'Ideen').trigger('click')
    expect(labels()).toEqual([
      'Board öffnen',
      'Neue Session in diesem Feature',
      'Arbeitsstand mit PR anlegen',
      'Feature bearbeiten …',
      'Als Fastlane markieren',
      'Epic …',
      'Nach obenAlt+↑',
      'Nach untenAlt+↓'
    ])
    await choose('Epic …')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'pick', feature: 'ideen' })
  })

  it('hat im geöffneten Epic zusätzlich „Aus Epic entfernen“, das nur die Zeile epic: entfernt', async () => {
    const { wrapper, api } = await mountList()
    api.workflow.assignEpic.mockResolvedValue([{ feature: 'dorf', result: { kind: 'saved' } }])
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    await featureMore(wrapper, 'Dorf').trigger('click')
    expect(labels()).toEqual([
      'Board öffnen',
      'Neue Session in diesem Feature',
      'Arbeitsstand mit PR anlegen',
      'Feature bearbeiten …',
      'Als Fastlane markieren',
      'Epic …',
      'Aus Epic entfernen',
      'Nach obenAlt+↑',
      'Nach untenAlt+↓'
    ])
    await choose('Aus Epic entfernen')
    expect(api.workflow.assignEpic).toHaveBeenCalledWith({ epic: '', features: [{ feature: 'dorf', hash: '' }] })
    expect(useNoticesStore().notice?.text).toBe('Dorf steht wieder direkt in der Übersicht.')
  })

  it('setzt den Fokus nach „Aus Epic entfernen“ auf die nächste Zeile, bei der letzten auf die vorherige', async () => {
    const { wrapper, workflow, api } = await mountList()
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    const rowIds = () =>
      [...document.querySelectorAll<HTMLElement>('.feature-list [data-feature]')].map((row) => row.dataset['feature']!)
    const remove = async (title: string, id: string) => {
      api.workflow.assignEpic.mockResolvedValue([{ feature: id, result: { kind: 'saved' } }])
      await featureMore(wrapper, title).trigger('click')
      await choose('Aus Epic entfernen')
      // Der neue Stand kommt später: Das Feature verlässt das Epic.
      workflow.snapshot = snapshot({
        features: workflow.features.map((one) => (one.id === id ? { ...one, epic: '' } : one)),
        tickets: gameTickets
      })
      await flushPromises()
    }
    const before = rowIds()
    expect(before.length).toBeGreaterThan(2)
    await remove(before[1]![0]!.toUpperCase() + before[1]!.slice(1), before[1]!)
    expect((document.activeElement as HTMLElement).dataset['feature']).toBe(before[2])
    const last = before.at(-1)!
    for (const id of before.slice(2, -1)) await remove(id[0]!.toUpperCase() + id.slice(1), id)
    expect((document.activeElement as HTMLElement).dataset['feature']).toBe(last)
    await remove(last[0]!.toUpperCase() + last.slice(1), last)
    expect((document.activeElement as HTMLElement).dataset['feature']).toBe(before[0])
  })

  it('setzt den Fokus auf die Überschrift, wenn das letzte Feature das Epic verlässt', async () => {
    const { wrapper, workflow, api } = await mountList()
    useWorkflowNavigationStore().showEpic('spaeter')
    workflow.snapshot = snapshot({
      features: [
        ...gameFeatures.filter(({ id }) => id !== 'kamera'),
        { ...gameFeatures.find(({ id }) => id === 'kamera')!, epic: 'spaeter' }
      ],
      tickets: gameTickets
    })
    await flushPromises()
    api.workflow.assignEpic.mockResolvedValue([{ feature: 'kamera', result: { kind: 'saved' } }])
    await featureMore(wrapper, 'Kamera').trigger('click')
    await choose('Aus Epic entfernen')
    workflow.snapshot = snapshot({ features: gameFeatures, tickets: gameTickets })
    await flushPromises()
    expect(document.activeElement?.id).toBe('feature-list-heading')
  })

  it('nennt ein Feature, dessen spec.md sich geändert hat', async () => {
    const { wrapper, api } = await mountList()
    api.workflow.assignEpic.mockResolvedValue([{ feature: 'dorf', result: { kind: 'changed' } }])
    useWorkflowNavigationStore().showEpic('welt')
    await flushPromises()
    await featureMore(wrapper, 'Dorf').trigger('click')
    await choose('Aus Epic entfernen')
    expect(useNoticesStore().notice?.text).toContain('Bei Dorf blieb die spec.md unverändert')
  })
})
