/**
 * Der Import-Plan für die erfundene Quelle unter
 * `fixtures/workflow-board/import/quelle/` (siehe README dort).
 */
import { describe, expect, it } from 'vitest'
import { planImport } from '@src/shared/workflow/import/plan'
import type { ImportPlan } from '@src/shared/workflow/import/plan-model'
import { surveyImport } from '@src/shared/workflow/import/survey'
import { defaultImportMapping, mappedStatusCounts } from '@src/shared/workflow/import/survey-model'
import { importedTicketMarkdown } from '@src/shared/workflow/import/render'
import { readTicket } from '@src/shared/workflow/markdown'
import { fileHeadings } from '@src/shared/workflow/prompt'
import { messagesFor } from '@src/shared/i18n'
import { entryPath } from '@src/shared/brands'
import { fixtureFiles } from './fixture-files.testutil'
import { labels, noExisting } from './files.testutil'

const files = fixtureFiles

const survey = surveyImport(files)
const mapping = defaultImportMapping(survey)
const result = planImport({ files, mapping, existing: noExisting, labels }) as ImportPlan

const titles = (title: string) =>
  result.features
    .find((one) => one.title === title)
    ?.tickets.map(({ number, title, partOf }) => [number, title, partOf])

describe('Fixture: Stadtbibliothek', () => {
  it('liest alle Markdown-Dateien ohne `.obsidian/`', () => {
    expect(files).toHaveLength(39)
    expect(files.some(({ path }) => path.startsWith('.obsidian'))).toBe(false)
  })

  it('zählt Typen und Ticket-Status mit Vorbelegung', () => {
    // Die zwei Dateien mit ungültiger Frontmatter zählen nicht als „ohne Typ“.
    expect(survey.withoutType).toBe(3)
    expect(Object.fromEntries(survey.types.map(({ value, count }) => [value, count]))).toEqual({
      PBI: 12,
      Feature: 5,
      UserStory: 3,
      Bug: 2,
      'Domain Card': 2,
      Documentation: 2,
      Epic: 2,
      Issue: 2,
      FEATURE: 1,
      Story: 1,
      Task: 1,
      epic: 1
    })
    expect(mapping.types).toMatchObject({
      Epic: { level: 'epic' },
      epic: { level: 'epic' },
      FEATURE: { level: 'feature' },
      UserStory: { level: 'ticket', ticketType: 'task' },
      Issue: { level: 'ticket', ticketType: 'bug' },
      'Domain Card': { level: 'skip' },
      Documentation: { level: 'skip' }
    })
    expect(Object.fromEntries(mappedStatusCounts(survey, mapping).map(({ value, count }) => [value, count]))).toEqual({
      New: 8,
      'In Progress': 4,
      '': 3,
      Done: 3,
      Closed: 1,
      'In Review': 1,
      'In Test': 2,
      Ready: 2,
      Rejected: 1,
      Removed: 1,
      Resolved: 1
    })
    expect(mapping.statuses).toMatchObject({ '': 'needs-triage', 'In Test': 'ready-for-human', Removed: 'wontfix' })
  })

  it('die Summe der Zähler ist die Zahl der Dateien', () => {
    expect(result.counts).toEqual({
      epic: 3,
      feature: 6,
      ticket: 15,
      'without-feature': 2,
      'parent-not-found': 3,
      'duplicate-name': 1,
      skipped: 7,
      'invalid-frontmatter': 2,
      'already-imported': 0
    })
    expect(Object.values(result.counts).reduce((a, b) => a + b, 0)).toBe(files.length)
  })

  it('Epics, Features und ihre Epics', () => {
    expect(result.epics.map(({ id, title }) => [id, title])).toEqual([
      ['ausleihe-digital', 'Ausleihe digital'],
      ['bestand-und-katalog', 'Bestand und Katalog'],
      ['veranstaltungen', 'Veranstaltungen']
    ])
    expect(result.features.map(({ folder, epic, sunset }) => [folder, epic, sunset])).toEqual([
      ['kinderecke', undefined, false],
      ['lesungen-planen', 'veranstaltungen', false],
      ['mahnwesen-alt', 'ausleihe-digital', true],
      ['medienrueckgabe-automat', 'bestand-und-katalog', false],
      ['online-verlaengerung', 'ausleihe-digital', false],
      ['vormerkungen', 'ausleihe-digital', false],
      ['ohne-feature', undefined, false]
    ])
  })

  it('vierte und fünfte Stufe im Feature des obersten Ticket-Vorfahren', () => {
    expect(titles('Online-Verlängerung')).toEqual([
      ['01', 'PBI-102 Verlängerungsfrist anzeigen', undefined],
      ['02', 'PBI-101 Verlängerung im Konto', undefined],
      ['03', 'UserStory Erinnerung per Mail', '02'],
      ['04', 'UserStory Push-Hinweis', '02']
    ])
    expect(titles('Vormerkungen')).toEqual([
      ['01', 'Story Vormerkung per App', undefined],
      ['02', 'PBI-110 Vormerkung abbrechen', undefined],
      ['03', 'Story Warteliste', undefined]
    ])
  })

  it('Tickets ohne Feature, nicht gefundene Elternteile und doppelte Namen mit Dateiliste', () => {
    expect(titles('Ohne Feature')?.map(([, title]) => title)).toEqual([
      'Bug Waise',
      'Issue Ohne Zuhause',
      'PBI-120 Lesesaal buchen',
      'PBI-130 Spielecke',
      'Rückgabe-Station'
    ])
    const paths = (outcome: string) => result.outcomes.filter((one) => one.outcome === outcome).map(({ path }) => path)
    expect(paths('parent-not-found')).toEqual([
      'Backlog/PBI-120 Lesesaal buchen.md',
      'Backlog/PBI-130 Spielecke.md',
      'Fehler/Issue Ohne Zuhause.md'
    ])
    expect(paths('duplicate-name')).toEqual(['Backlog/Notizen.md'])
  })

  it('Quell-ID, Text und übrige Frontmatter eines Tickets', () => {
    const tickets = result.features.flatMap((one) => one.tickets)
    const pbi = tickets.find(({ title }) => title === 'PBI-101 Verlängerung im Konto')
    expect(pbi).toMatchObject({ sourceId: 'PBI-101', status: 'claimed', ticketType: 'task' })
    expect(pbi?.body).toContain('## Akzeptanzkriterien\n\n- [ ] Der Knopf fehlt')
    expect(pbi?.origin).toEqual([
      { key: 'type', value: 'PBI' },
      { key: 'pbl-id', value: 'PBI-101' },
      { key: 'parent', value: '[[Online-Verlängerung]]' },
      { key: 'status', value: 'In Progress' },
      { key: 'order', value: '2' },
      { key: 'moscow', value: 'Must' },
      { key: 'assignee', value: '[[Erika Beispiel]]' },
      { key: 'created', value: '2026-10-01' },
      { key: 'tags', value: 'konto, verlaengerung' }
    ])
    expect(tickets.find(({ title }) => title.startsWith('PBI-102'))?.sourceId).toBe('007')
    expect(tickets.find(({ title }) => title.startsWith('PBI-110'))?.sourceId).toBe('110')
  })

  describe('Dateiformate (Ordner Formate/)', () => {
    const kinderecke = () => result.features.find(({ title }) => title === 'Kinderecke')?.tickets ?? []
    const ticket = (sourceId: string) => kinderecke().find((one) => one.sourceId === sourceId)
    const fileLabels = { criteria: fileHeadings.de.criteria, ...messagesFor('de').workflow.requirementsImport.file }
    const read = (sourceId: string) =>
      readTicket(
        entryPath('.scratch/kinderecke/issues/01-x.md'),
        importedTicketMarkdown(ticket(sourceId)!, fileLabels),
        'h'
      )!

    it('liest Frontmatter mit Windows-Zeilenenden und mit BOM; der Text hat danach LF', () => {
      expect(files.find(({ path }) => path.endsWith('Windows.md'))?.text).toContain('\r\n')
      expect(files.find(({ path }) => path.endsWith('Mit BOM.md'))?.text.startsWith('\ufeff')).toBe(true)
      expect(ticket('PBI-160')).toMatchObject({ title: 'PBI-160 Zeilenenden Windows', status: 'ready-for-agent' })
      expect(ticket('PBI-160')?.body).not.toContain('\r')
      expect(ticket('PBI-161')).toMatchObject({ title: 'PBI-161 Mit BOM', status: 'needs-triage' })
      expect(read('PBI-160').criteria.map(({ label }) => label)).toEqual(['Die Frontmatter wird gelesen.'])
    })

    it('eine Trennlinie `---` im Text bleibt Text, auch im angelegten Ticket', () => {
      expect(ticket('PBI-162')?.body).toBe(
        'Oben.\n\n---\n\nUnten, nach einer Trennlinie.\n\n## Akzeptanzkriterien\n\n- [ ] Beide Teile stehen im Ticket.'
      )
      const read162 = read('PBI-162')
      expect(read162).toMatchObject({ title: 'PBI-162 Trennlinie', status: 'needs-triage' })
      expect(read162.criteria.map(({ label }) => label)).toEqual(['Beide Teile stehen im Ticket.'])
    })

    it('ein Callout bleibt, wie er ist', () => {
      expect(ticket('PBI-163')?.body).toBe(
        '> [!note] Hinweis\n> Bilderbücher nach Alter sortieren.\n\nRegal für die Kleinsten.'
      )
    })

    it('ungültige Frontmatter (doppelter Schlüssel, YAML-Fehler) wird nicht importiert und steht in eigener Liste', () => {
      const invalid = result.outcomes.filter(({ outcome }) => outcome === 'invalid-frontmatter').map(({ path }) => path)
      expect(invalid).toEqual(['Formate/Doppelter Schlüssel.md', 'Inbox/Kaputt.md'])
    })
  })
})
