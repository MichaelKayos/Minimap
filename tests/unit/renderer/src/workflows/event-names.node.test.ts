import { beforeEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { describeEvent, eventGroups, filterRows, withFilter } from '@src/renderer/src/workflows/event-names'
import { coreEventNames } from '@src/shared/contract/events'
import { eventNameTexts } from '@src/shared/i18n/event-names'
import { filterFields } from '@src/shared/workflows/trigger-events'

const project = {
  columns: [
    { value: 'build', label: 'Bauen' },
    { value: 'verify', label: 'Nachprüfen' }
  ],
  labels: [{ value: 'ready-for-dev', label: 'ready-for-dev' }]
}

beforeEach(() => setLanguage('de'))

describe.each(['de', 'en'] as const)('Namen des Ereigniskatalogs in %s', (language) => {
  const texts = eventNameTexts[language]

  it.each(coreEventNames.map((name) => [name as string]))('%s hat Gruppe, Namen, Felder und feste Werte', (name) => {
    expect(texts.groups[name.split('.')[0] ?? ''], `Gruppe von ${name}`).toBeTruthy()
    expect(texts.events[name]?.label, `Name von ${name}`).toBeTruthy()
    for (const field of filterFields(name)) {
      expect(
        texts.events[name]?.fields?.[field.name] ?? texts.fields[field.name],
        `${name}: ${field.name}`
      ).toBeTruthy()
      for (const word of field.words ?? [])
        expect(texts.values[field.name]?.[word], `${name}: ${field.name} = ${word}`).toBeTruthy()
    }
  })
})

describe('Liste der Ereignisse', () => {
  const found = (query: string, selected = '') =>
    eventGroups(query, selected).flatMap(({ events }) => events.map(({ name }) => name))

  it('bietet jedes Ereignis des Katalogs genau einmal', () => {
    expect(found('').sort()).toEqual([...coreEventNames].sort())
  })

  it('findet nach Gruppe, Namen und technischem Namen, ohne Groß und Klein', () => {
    expect(found('spalte GEWECHSELT')).toEqual(['ticket.moved'])
    expect(found(' ticket.mov ')).toEqual(['ticket.moved'])
    expect(found('systemmonitor')).toEqual(['system-monitor.pressure-changed'])
    expect(found('gibt es nicht')).toEqual([])
  })

  it('führt ein gewähltes Ereignis einer eigenen Erweiterung mit seinem technischen Namen', () => {
    expect(eventGroups('', 'ext.acme.done').at(-1)).toEqual({
      group: 'Eigene Erweiterung',
      events: [{ name: 'ext.acme.done', label: 'ext.acme.done' }]
    })
  })
})

describe('Felder des Filters', () => {
  const row = (event: string, where: Record<string, unknown>, field: string, values = project) =>
    filterRows(event, where, values).find(({ name }) => name === field)

  it('gibt festen Werten und Spalten eine Auswahl', () => {
    expect(row('workflow.run-waiting', {}, 'limit')).toEqual({
      name: 'limit',
      label: 'Grenze',
      value: '',
      known: true,
      kind: 'select',
      options: [
        { value: 'steps', label: 'Schritte' },
        { value: 'budget', label: 'Budget' }
      ]
    })
    expect(row('ticket.moved', { to: 'build' }, 'to')).toEqual({
      name: 'to',
      label: 'Neue Spalte',
      value: 'build',
      known: true,
      kind: 'select',
      options: project.columns
    })
  })

  it('lässt Felder ohne bekannte Werte als Text, auch Spalten ohne Board', () => {
    expect(row('ticket.moved', { ticket: 'a.md' }, 'ticket')).toMatchObject({
      kind: 'text',
      value: 'a.md',
      options: []
    })
    expect(filterRows('ticket.moved', {}, {}).map(({ kind }) => kind)).toEqual(['text', 'text', 'text'])
  })

  it('nennt kein Feld, das kein Text ist', () => {
    expect(filterRows('access.requested', {}, {}).map(({ name }) => name)).toEqual(['level'])
  })

  it.each([
    ['ein Präfix', 'files.changed', { folder: { prefix: 'src' } }, 'folder', 'Beginnt mit „src“'],
    ['einen leeren Text', 'files.changed', { folder: '' }, 'folder', 'Leer'],
    ['ein unbekanntes Wort', 'workflow.run-ended', { outcome: 'great' }, 'outcome', 'great'],
    ['eine gelöschte Spalte', 'ticket.moved', { to: 'gone' }, 'to', 'gone'],
    ['ein Feld einer eigenen Erweiterung', 'ext.acme.done', { item: { prefix: 'a' } }, 'item', 'Beginnt mit „a“']
  ])('zeigt %s als eigene Auswahl und behält den Wert', (_case, event, where, field, label) => {
    const shown = row(event, where, field)
    expect(shown?.kind).toBe('select')
    expect(shown?.options.find(({ value }) => value === shown.value)?.label).toBe(label)
    expect(withFilter(where, field, shown?.value ?? '')).toEqual(where)
  })

  it('ändert nur das eigene Feld und lässt ohne Rest den Filter weg', () => {
    const where = { ticket: { prefix: '.scratch/' }, to: 'build' }
    expect(withFilter(where, 'to', ' verify ')).toEqual({ ...where, to: 'verify' })
    expect(withFilter(where, 'to', '')).toEqual({ ticket: { prefix: '.scratch/' } })
    expect(withFilter({ to: 'build' }, 'to', ' ')).toBeUndefined()
  })
})

describe('Zeile zu einem gewählten Ereignis', () => {
  it.each<[string, Record<string, unknown>, string]>([
    ['pull-requests.label-added', { label: 'ready-for-dev' }, 'Pull Request · Label „ready-for-dev“ gesetzt'],
    ['pull-requests.label-added', {}, 'Pull Request · Label gesetzt'],
    [
      'pull-requests.checks-finished',
      { result: 'passed', base: 'main' },
      'Pull Request · Prüfungen beendet · Zielbranch: main · Bestanden'
    ],
    ['ticket.moved', { to: 'build' }, 'Ticket · Spalte gewechselt · Neue Spalte: Bauen'],
    ['files.changed', { folder: { prefix: 'src' } }, 'Dateien · Datei geändert · Ordner: Beginnt mit „src“'],
    ['ext.acme.done', { item: 'a' }, 'Eigene Erweiterung · ext.acme.done · item: a']
  ])('beschreibt %s mit %j', (event, where, line) => {
    expect(describeEvent(event, where, project)).toBe(line)
  })

  it('folgt der Sprache', () => {
    setLanguage('en')
    expect(describeEvent('pull-requests.label-added', { label: 'done' }, {})).toBe('Pull request · Label “done” added')
  })
})
