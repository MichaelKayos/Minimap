/** Der Reiter „Freigabe“ auf der Seite eines Releases (releases/10): Stand, Abhaken, Hinzufügen, Entfernen, nur Lesen. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Release, ReleaseCriterion } from '@src/shared/releases/model'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { sids } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'
import { numbered, readFile, releaseFile } from '@tests/unit/release-builders'
import { answerSaves, boardTickets, keepsFocus, openReleases, wordsOf } from './releases.testutil'

const manual: ReleaseCriterion = { title: 'Doku gelesen', done: false }
const signed: ReleaseCriterion = { title: 'Recht geprüft', done: true }
const search: ReleaseCriterion = { title: 'Suche fertig', ticket: 'updates/01' }
const load: ReleaseCriterion = { title: 'Laden fertig', ticket: 'updates/02' }
const animals: ReleaseCriterion = { title: 'Tiere fertig', ticket: 'farm/02' }
const gone: ReleaseCriterion = { title: 'Lizenz', ticket: 'farm/99' }

/** Öffnet die Seite von 0.2.0 und dort den Reiter „Freigabe“. */
async function openCriteria(criteria: ReleaseCriterion[], fields: Partial<Release> = {}) {
  const view = await openReleases([releaseFile({ version: '0.2.0', name: 'Hof', criteria, ...fields })])
  const { api, wrapper } = view
  const saved = answerSaves(api)
  await view.openPage(fields.status === 'released' || fields.status === 'cancelled')
  const tab = (key: string) => wrapper.get(`[role="tab"][data-tab="${key}"]`)
  await tab('criteria').trigger('click')
  const panel = () => wrapper.get('[role="tabpanel"]')
  const rows = (): string[] =>
    panel()
      .findAll('.rows > li')
      .map((row) => wordsOf(row.element))
  const save = async (): Promise<string> => {
    await wrapper.get('.release-form').trigger('submit')
    await flushPromises()
    const diff = wrapper.get('.workflow-dialog').text()
    expect(saved).toEqual([])
    await wrapper.get('.workflow-dialog form').trigger('submit')
    await flushPromises()
    return diff
  }
  /** Öffnet „Kriterium hinzufügen …“, tippt Titel und Suche und bestätigt. */
  const add = async (title: string, query?: string): Promise<void> => {
    await view.button('Kriterium hinzufügen …')!.trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
    const dialog = wrapper.get('.workflow-dialog')
    await dialog.get('input').setValue(title)
    if (query !== undefined) {
      const field = dialog.get('[role="combobox"]')
      await field.trigger('focus')
      await field.setValue(query)
    }
    await dialog.get('form').trigger('submit')
    await flushPromises()
  }
  return { ...view, saved, tab, panel, rows, save, add }
}

const change = (criteria: ReleaseCriterion[]) => [[{ fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields: { criteria } }]]

describe('Liste', () => {
  it('nennt je Kriterium Titel, Ticket und Stand als Wort, die Summe und am Reiter die offenen', async () => {
    const view = await openCriteria([search, load, animals, gone, manual, signed])
    useSessionsStore().sessions = [session({ id: 's1', status: 'running' })]
    await view.showTickets(
      boardTickets().map((one) => (one.title === 'Updates laden' ? { ...one, sessions: sids('s1') } : one))
    )
    expect(view.rows()).toEqual([
      'updates #01 Suche fertig erfüllt',
      'updates #02 Laden fertig läuft',
      'farm #02 Tiere fertig blockiert',
      'farm #99 Lizenz nicht gefunden',
      'Doku gelesen offen',
      'Recht geprüft erfüllt'
    ])
    expect(view.panel().get('.sum').text()).toBe('2 von 6 erfüllt')
    expect(wordsOf(view.tab('criteria').element)).toBe('Freigabe 4 offen')
    // Nur ohne Ticket gibt es ein Kästchen.
    expect(
      view
        .panel()
        .findAll('input')
        .map((one) => one.attributes('aria-label'))
    ).toEqual(['Doku gelesen', 'Recht geprüft'])
  })

  it('ohne Kriterien steht das da, und der Reiter trägt keine Zahl', async () => {
    const { panel, tab } = await openCriteria([])
    expect(panel().text()).toContain('Keine Freigabekriterien')
    expect(tab('criteria').text()).toBe('Freigabe')
  })

  it('beginnt mit „Umfang“; die Pfeiltasten wechseln den Reiter und nehmen den Fokus mit', async () => {
    const { tab, panel, wrapper } = await openCriteria([manual])
    expect(tab('criteria').attributes('aria-selected')).toBe('true')
    expect(panel().attributes('aria-labelledby')).toBe(tab('criteria').attributes('id'))
    await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(tab('scope').attributes()).toMatchObject({ 'aria-selected': 'true', tabindex: '0' })
    expect(tab('criteria').attributes('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(tab('scope').element)
    expect(panel().find('.release-criteria').exists()).toBe(false)
  })
})

describe('Von Hand abhaken', () => {
  it('schreibt `done` erst nach dem Diff, mit einem Aufruf nur mit `criteria`', async () => {
    const { panel, rows, save, saved } = await openCriteria([search, manual])
    await panel().get('input').setValue(true)
    expect(rows()[1]).toBe('Doku gelesen erfüllt')
    expect(await save()).toContain('"title":"Doku gelesen","done":true')
    expect(saved).toEqual(change([search, { ...manual, done: true }]))
  })

  it('öffnet wieder; zurück auf dem gelesenen Stand gibt es nichts zu speichern', async () => {
    const { panel, button, save, saved } = await openCriteria([signed])
    await panel().get('input').setValue(false)
    expect(button('Speichern …')).toBeDefined()
    await panel().get('input').setValue(true)
    expect(button('Speichern …')).toBeUndefined()
    await panel().get('input').setValue(false)
    await save()
    expect(saved).toEqual(change([{ ...signed, done: false }]))
  })

  it('kommt mit dem Namen in einen Diff; „Verwerfen“ nimmt beides zurück', async () => {
    const { panel, wrapper, button, rows, save, saved } = await openCriteria([manual])
    const type = async (): Promise<void> => {
      await panel().get('input').setValue(true)
      await wrapper.get('.release-form input').setValue('Weide')
    }
    await type()
    await button('Verwerfen')!.trigger('click')
    expect(rows()).toEqual(['Doku gelesen offen'])
    await type()
    await save()
    expect(saved).toEqual([
      [{ fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields: { name: 'Weide', criteria: [{ ...manual, done: true }] } }]
    ])
  })
})

describe('Hinzufügen und entfernen', () => {
  it('fügt ein Kriterium ohne Ticket an', async () => {
    const { add, rows, save, saved, wrapper } = await openCriteria([search])
    await add('  Doku gelesen ')
    expect(wrapper.find('.workflow-dialog').exists()).toBe(false)
    expect(rows()[1]).toBe('Doku gelesen offen')
    await save()
    expect(saved).toEqual(change([search, manual]))
  })

  it('fügt ein Kriterium mit dem gesuchten Ticket an, auch einem erledigten', async () => {
    const { add, rows, save, saved } = await openCriteria([])
    await add('Suche fertig', 'updates suchen')
    expect(rows()).toEqual(['updates #01 Suche fertig erfüllt'])
    await save()
    expect(saved).toEqual(change([search]))
  })

  it('bleibt bei einer Suche ohne Treffer offen und fügt nichts an', async () => {
    const { add, wrapper, panel } = await openCriteria([])
    await add('Suche fertig', 'gibt es nicht')
    expect(wrapper.get('.workflow-dialog [role="combobox"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('.workflow-dialog [role="status"]').text()).toBe('Nichts gefunden')
    expect(panel().find('.rows').exists()).toBe(false)
  })

  it('der Klick auf einen Knopf nimmt der Suche nicht den Fokus, sonst rückte der Knopf unter ihm weg', async () => {
    const { button, wrapper } = await openCriteria([])
    await button('Kriterium hinzufügen …')!.trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
    const dialog = wrapper.get('.workflow-dialog')
    const field = dialog.get('[role="combobox"]')
    await field.trigger('focus')
    await field.setValue('tiere')
    expect(keepsFocus(dialog.findAll('button'))).toEqual([true, true, true])
    expect(keepsFocus([field])).toEqual([false])
  })

  it('fügt ohne Titel nichts an', async () => {
    const { add, wrapper, panel } = await openCriteria([])
    await add('  ')
    expect(wrapper.find('.workflow-dialog').exists()).toBe(true)
    expect(panel().find('.rows').exists()).toBe(false)
  })

  it('entfernt ein Kriterium nach dem Diff; der Fokus geht auf das nächste, zuletzt auf „Kriterium hinzufügen …“', async () => {
    const { panel, save, saved, button } = await openCriteria([manual, search])
    const remove = (title: string) => panel().get(`button[aria-label="${title} entfernen"]`)
    await remove('Doku gelesen').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(remove('Suche fertig').element)
    await remove('Suche fertig').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(button('Kriterium hinzufügen …')!.element)
    await save()
    expect(saved).toEqual(change([]))
  })
})

describe('Nur lesen (D9)', () => {
  it.each(['released', 'cancelled'] as const)('%s: Stand ohne Kästchen und ohne Knöpfe', async (status) => {
    const { panel, rows } = await openCriteria([search, manual], { status, releaseDate: '2026-12-01' })
    expect(rows()).toEqual(['updates #01 Suche fertig erfüllt', 'Doku gelesen offen'])
    expect(panel().findAll('input, button')).toHaveLength(0)
  })

  it('eine Datei, die ungültig wird, zeigt nur ihren Grund, ohne Reiter, Kästchen und Hinzufügen', async () => {
    const { send, wrapper, textOf } = await openCriteria([manual])
    const head = 'schema_version: 1\nversion: "0.4.0"\ncriteria:\n  - title: "Doku"\n    done: false'
    await send([readFile('0.2.0.md', head)])
    expect(textOf('.release-page .body')).toBe('Version ungleich DateinameDatei öffnen')
    expect(wrapper.findAll('[role="tab"], input[type="checkbox"]')).toHaveLength(0)
  })
})

it('die Suche findet Kennung und Titel und zeigt höchstens 50 Tickets', async () => {
  const { showTickets, button, wrapper } = await openCriteria([])
  await showTickets(Array.from({ length: 60 }, (_, at) => numbered(`farm/${at + 10}`, { title: `Feld ${at + 10}` })))
  await button('Kriterium hinzufügen …')!.trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  const field = wrapper.get('[role="combobox"]')
  await field.trigger('focus')
  await field.trigger('click')
  expect(wrapper.findAll('[role="option"]')).toHaveLength(50)
  expect(wrapper.get('.combobox-results [role="status"]').text()).toBe('Nur die ersten 50 Treffer.')
  await field.setValue('farm #69')
  expect(wrapper.findAll('[role="option"]').map((one) => wordsOf(one.element))).toEqual([
    expect.stringContaining('farm #69 Feld 69')
  ])
  await field.trigger('keydown', { key: 'Enter' })
  expect((field.element as HTMLInputElement).value).toBe('farm #69 Feld 69')
  await wrapper.get('button[aria-label="farm #69 Feld 69 entfernen"]').trigger('click')
  expect((field.element as HTMLInputElement).value).toBe('')
})
