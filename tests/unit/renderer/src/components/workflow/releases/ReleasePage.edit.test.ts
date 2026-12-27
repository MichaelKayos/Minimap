/** Name, Zieldatum und Status auf der Seite eines Releases ändern (releases/08): Diff, ein Aufruf, `changed`, D13. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import type { ReleaseChange, ReleaseFile } from '@src/shared/releases/change'
import type { Release } from '@src/shared/releases/model'
import { newer, releaseFile } from '@tests/unit/release-builders'
import { useReleasePlanningStore } from '@src/renderer/src/stores/release-planning'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { openPlanning } from './planning.testutil'
import { answerSaves } from './releases.testutil'

const fileOf = (fields: Partial<Release> = {}): ReleaseFile =>
  releaseFile({ version: '0.2.0', name: 'Bauernhof', plannedReleaseDate: '2027-01-15', ...fields })

/** Die Seite von 0.2.0; die Vorschau zeigt die geänderten Felder als neue Zeilen. */
async function openEdit(fields: Partial<Release> = {}) {
  const view = await openPlanning([fileOf(fields)])
  const { api, wrapper, button } = view
  const saved = answerSaves(api)
  await view.openPage(fields.status === 'cancelled')
  const name = () => wrapper.get<HTMLInputElement>('.release-form input[type="text"]')
  const date = () => wrapper.get<HTMLInputElement>('.release-form input[type="date"]')
  const status = () => wrapper.get<HTMLSelectElement>('.release-form select')
  const openDiff = async (): Promise<void> => {
    await wrapper.get('.release-form').trigger('submit')
    await flushPromises()
  }
  const dialog = () => wrapper.find('.workflow-dialog')
  const confirm = async (): Promise<void> => {
    await dialog().get('form').trigger('submit')
    await flushPromises()
  }
  const isOpen = (): boolean => useWorkflowDialogsStore().current !== undefined
  return { ...view, button, saved, name, date, status, openDiff, dialog, confirm, isOpen }
}

describe('Ein offenes Release ändern', () => {
  it.each([
    ['Name', 'name', 'Hof', { name: 'Hof' }],
    ['Zieldatum', 'date', '2027-02-01', { plannedReleaseDate: '2027-02-01' }],
    ['kein Zieldatum', 'date', '', { plannedReleaseDate: null }],
    ['Status', 'status', 'in-progress', { status: 'in-progress' }]
  ] as const)('%s: zeigt erst den Diff und schreibt dann genau dieses Feld', async (_word, field, value, fields) => {
    const view = await openEdit()
    expect(view.button('Speichern …')).toBeUndefined()
    await view[field]().setValue(value)
    await view.openDiff()
    const [[key, written]] = Object.entries(fields) as [[string, unknown]]
    expect(view.dialog().text()).toContain(`${key}: ${String(written)}`)
    expect(view.saved).toEqual([])
    await view.confirm()
    expect(view.saved).toEqual([[{ fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields }]])
    expect(view.isOpen()).toBe(false)
  })

  it('bietet „veröffentlicht“ nicht an und kein Feld für die Version', async () => {
    const { status, wrapper } = await openEdit()
    expect(
      status()
        .findAll('option')
        .map((one) => one.text())
    ).toEqual(['geplant', 'in Arbeit', 'abgesagt'])
    expect(wrapper.findAll('.release-form :is(input, select)')).toHaveLength(3)
  })

  it('„Verwerfen“ stellt den gelesenen Stand her; nach dem Speichern gilt der neue Stand ohne Eingabe', async () => {
    const { name, button, openDiff, confirm, send } = await openEdit()
    await name().setValue('Hof')
    await button('Verwerfen')!.trigger('click')
    await flushPromises()
    expect(name().element.value).toBe('Bauernhof')
    expect(document.activeElement).toBe(name().element)

    await name().setValue('Hof')
    await openDiff()
    await confirm()
    await send([newer(fileOf({ name: 'Hof' }))])
    expect(button('Speichern …')).toBeUndefined()
    await send([fileOf({ name: 'Von außen' })])
    expect(name().element.value).toBe('Von außen')
  })

  it('ein Leerzeichen am Ende des Namens ist keine Änderung, bleibt beim Tippen aber stehen', async () => {
    const { name, button, send, openDiff, isOpen } = await openEdit()
    await name().setValue('Bauernhof ')
    expect(button('Speichern …')).toBeUndefined()
    expect(button('Veröffentlichen …')?.attributes('disabled')).toBeUndefined()
    await openDiff()
    expect(isOpen()).toBe(false)
    await name().setValue('Neuer ')
    await send([newer(fileOf())])
    expect(name().element.value).toBe('Neuer ')
  })

  it('behält die Eingabe beim Wechsel zu den Bahnen und zurück', async () => {
    const { name, openPage, button } = await openEdit()
    await name().setValue('Hof')
    useWorkflowNavigationStore().showReleases()
    await flushPromises()
    await openPage()
    expect(name().element.value).toBe('Hof')
    expect(button('Speichern …')).toBeDefined()
  })

  it('ein veröffentlichtes Release hat keine Felder', async () => {
    const { wrapper, openPage } = await openPlanning([fileOf({ status: 'released', releaseDate: '2026-12-01' })])
    await openPage(true)
    expect(wrapper.find('.release-form').exists()).toBe(false)
  })
})

describe('Absagen (D13)', () => {
  it('geht nicht, solange ein Zug das Release berührt; andere Eingaben gehen', async () => {
    const { status, wrapper, openDiff, isOpen } = await openEdit()
    useReleasePlanningStore().move({ entry: { kind: 'feature', id: 'farm' }, from: null, to: '0.2.0.md' })
    const save = () => wrapper.get('.release-form [type="submit"]')
    await status().setValue('cancelled')
    expect(save().attributes('disabled')).toBeDefined()
    await openDiff()
    expect(isOpen()).toBe(false)
    await status().setValue('in-progress')
    expect(save().attributes('disabled')).toBeUndefined()
  })

  it('steht dann unter „Abgeschlossen“, ist kein Ziel beim Einplanen und lässt sich dort wieder planen', async () => {
    const view = await openEdit()
    const { status, openDiff, confirm, send, saved, openPage, wrapper, row, menuWords } = view
    await status().setValue('cancelled')
    await openDiff()
    await confirm()
    expect(saved.at(-1)?.[0]?.fields).toEqual({ status: 'cancelled' })
    await send([newer(fileOf({ status: 'cancelled' })), releaseFile({ version: '0.3.0' })])

    useWorkflowNavigationStore().showReleases('open')
    await flushPromises()
    expect(await menuWords(row('Launch'))).not.toContain('Einplanen in 0.2.0')
    await openPage(true)
    expect(
      status()
        .findAll('option')
        .map((one) => one.text())
    ).toEqual(['geplant', 'abgesagt'])
    expect(wrapper.findAll('.release-form input')).toHaveLength(0)

    await status().setValue('planned')
    await openDiff()
    await confirm()
    expect(saved.at(-1)).toEqual([{ fileName: '0.2.0.md', hash: 'neu-0.2.0.md', fields: { status: 'planned' } }])
    await send([fileOf(), releaseFile({ version: '0.3.0' })])
    useWorkflowNavigationStore().showReleases('open')
    await flushPromises()
    expect(wrapper.findAll('.release-lane .version').map((one) => one.text())).toEqual(['0.2.0', '0.3.0'])
    expect(await menuWords(row('Launch'))).toContain('Einplanen in 0.2.0')
  })
})

describe('Ungültiges Datum', () => {
  it('ein halb getipptes Datum lässt sich nicht speichern, auch nicht als leeres', async () => {
    const { date, name, openDiff, isOpen, button, textOf } = await openEdit()
    await name().setValue('Hof')
    Object.defineProperty(date().element, 'validity', { value: { badInput: true }, configurable: true })
    await date().setValue('')
    expect(textOf('.release-form [role="alert"]')).toBe('Ungültig: Zieldatum')
    expect(date().attributes('aria-invalid')).toBe('true')
    expect(button('Speichern …')?.attributes('disabled')).toBeDefined()
    await openDiff()
    expect(isOpen()).toBe(false)
    await button('Verwerfen')!.trigger('click')
    await flushPromises()
    expect(date().element.value).toBe('2027-01-15')
    expect(button('Speichern …')).toBeUndefined()
  })
})

describe('Die Datei hat sich geändert (D8)', () => {
  it('behält bei `changed` die Eingabe, zeigt den neuen Stand und speichert auf ihn', async () => {
    const { api, wrapper, name, date, openDiff, confirm, dialog, isOpen, send, saved } = await openEdit()
    const accept = (changes: ReleaseChange[]) => {
      saved.push(changes)
      return { ok: true as const }
    }
    api.answer(contract.releases.save, () => ({ reason: 'changed', fileName: '0.2.0.md', written: [] }))
    await name().setValue('Hof')
    await openDiff()
    await confirm()
    expect(dialog().get('[role="alert"]').text()).toBe('0.2.0.md: Datei inzwischen geändert')
    expect(isOpen()).toBe(true)

    await send([newer(fileOf({ name: 'Von außen', plannedReleaseDate: '2027-03-01' }))])
    expect(name().element.value).toBe('Hof')
    expect(date().element.value).toBe('2027-03-01')
    expect(wrapper.get('h1.page-title').text()).toBe('0.2.0 Von außen')
    api.answer(contract.releases.save, accept)
    await confirm()
    expect(saved).toEqual([[{ fileName: '0.2.0.md', hash: 'neu-0.2.0.md', fields: { name: 'Hof' } }]])
  })
})
