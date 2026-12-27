/**
 * Was ein Import im Basisordner vorfindet, und der Rundlauf über die Fixture:
 * planen, Dateien rendern, mit dem Leser des Boards lesen, noch einmal planen.
 */
import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { messagesFor } from '@src/shared/i18n'
import { readTicket } from '@src/shared/workflow/markdown'
import { fileHeadings } from '@src/shared/workflow/prompt'
import { importExisting, type ExistingBoard } from '@src/shared/workflow/import/existing'
import { renumberTickets } from '@src/shared/workflow/import/place'
import { importPreview, MAX_PREVIEW_PATHS } from '@src/shared/workflow/import/preview'
import { planImport } from '@src/shared/workflow/import/plan'
import type { ImportPlan, PlannedTicket } from '@src/shared/workflow/import/plan-model'
import { importedSpecMarkdown, importedTicketFile, importedTicketMarkdown } from '@src/shared/workflow/import/render'
import { surveyImport } from '@src/shared/workflow/import/survey'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'
import { fixtureFiles } from './fixture-files.testutil'
import { labels, noExisting } from './files.testutil'

const files = fixtureFiles
const mapping = defaultImportMapping(surveyImport(files))
const fileLabels = { criteria: fileHeadings.de.criteria, ...messagesFor('de').workflow.requirementsImport.file }

/** Was im Basisordner stünde, wenn der Plan geschrieben wäre. */
function written(plan: ImportPlan, before: ExistingBoard): ExistingBoard {
  return {
    names: [...before.names, ...plan.features.filter((one) => !one.existing).map(({ folder }) => folder)],
    specs: [
      ...before.specs,
      ...plan.features
        .filter((one) => !one.existing)
        .map((feature) => ({ folder: feature.folder, text: importedSpecMarkdown(feature, fileLabels) }))
    ],
    tickets: [
      ...before.tickets,
      ...plan.features.flatMap((feature) =>
        feature.tickets.map((ticket) => ({
          feature: feature.folder,
          number: ticket.number,
          markdown: importedTicketMarkdown(ticket, fileLabels)
        }))
      )
    ],
    epics: [...before.epics, ...plan.epics.filter(({ isNew }) => isNew)]
  }
}

const empty: ExistingBoard = { names: [], specs: [], tickets: [], epics: [] }

describe('Rundlauf über die Fixture', () => {
  const first = planImport({ files, mapping, existing: noExisting, labels }) as ImportPlan

  it('das Board liest jedes importierte Ticket mit Status, Typ und Kriterien', () => {
    for (const feature of first.features) {
      for (const ticket of feature.tickets) {
        const path = entryPath(`.scratch/${feature.folder}/issues/${importedTicketFile(ticket)}`)
        const read = readTicket(path, importedTicketMarkdown(ticket, fileLabels), 'h')
        expect(read).toMatchObject({ number: ticket.number, status: ticket.status, type: ticket.ticketType })
      }
    }
    const pbi = first.features.flatMap(({ tickets }) => tickets).find(({ sourceId }) => sourceId === 'PBI-101')!
    const read = readTicket(entryPath('.scratch/x/issues/02-x.md'), importedTicketMarkdown(pbi, fileLabels), 'h')
    expect(read?.criteria.map(({ checked, label }) => [checked, label])).toEqual([
      [false, 'Der Knopf fehlt bei vorgemerkten Medien.'],
      [true, 'Die neue Frist steht sofort im Konto.']
    ])
  })

  it('ein zweiter Import derselben Quelle plant nichts', () => {
    const existing = importExisting(written(first, empty))
    const second = planImport({ files, mapping, existing, labels }) as ImportPlan
    expect(second.features).toEqual([])
    // Epics tragen kein imported_from: Sie werden über ID und Titel wiederverwendet, nicht neu angelegt.
    expect(second.epics.map(({ id, isNew }) => [id, isNew])).toEqual(first.epics.map(({ id }) => [id, false]))
    const dropped = new Set(['skipped', 'invalid-frontmatter', 'epic'])
    const imported = first.outcomes.filter(({ outcome }) => !dropped.has(outcome)).length
    expect(second.counts['already-imported']).toBe(imported)
  })

  it('eine neue Datei der Quelle kommt beim zweiten Import in ihren vorhandenen Ordner', () => {
    const existing = importExisting(written(first, empty))
    const more = [
      ...files,
      { path: 'Neu/PBI-150.md', text: '---\ntype: PBI\nparent: "[[Vormerkungen]]"\n---\nNeu.' },
      { path: 'Neu/Waise.md', text: '---\ntype: Bug\n---\nOhne.' }
    ]
    const second = planImport({ files: more, mapping, existing, labels }) as ImportPlan
    expect(second.features.map(({ folder, existing: there, tickets }) => [folder, there, tickets.length])).toEqual([
      ['vormerkungen', true, 1],
      ['ohne-feature', true, 1]
    ])
    expect(second.features[0]?.tickets[0]?.number).toBe('04')
  })
})

describe('Stand im Basisordner', () => {
  it('liest imported_from aus spec.md und Tickets, die höchste Nummer je Ordner und den Ordner „Ohne Feature“ am Marker, nicht am Titel', () => {
    const existing = importExisting({
      names: ['a', 'ohne-feature', 'eigen'],
      specs: [
        { folder: 'a', text: '---\ntitle: "A"\nimported_from: "Q/A.md"\nsource_id: "F-1"\n---\n# A\n' },
        // In einer anderen Sprache angelegt: Der Marker zählt, nicht der Titel.
        { folder: 'ohne-feature', text: '---\ntitle: "Without feature"\nimported_bucket: "without-feature"\n---\n' },
        { folder: 'eigen', text: '---\ntitle: "Ohne Feature"\n---\n' }
      ],
      tickets: [
        { feature: 'a', number: '07', markdown: '# 07: x\n' },
        { feature: 'a', number: '02', markdown: '---\nimported_from: Q/T.md\nsource_id: "007"\n---\n# 02: t\n' },
        { feature: 'ohne-feature', number: '01', markdown: "---\nimported_from: 'Q/W.md'\n---\n" },
        { feature: 'eigen', number: '01', markdown: '# 01: eigen\n' }
      ],
      epics: [{ id: 'e', title: 'E' }]
    })
    expect(existing).toEqual({
      featureFolders: ['a', 'ohne-feature', 'eigen'],
      epics: [{ id: 'e', title: 'E' }],
      importedFrom: ['Q/A.md', 'Q/T.md', 'Q/W.md'],
      places: {
        'Q/A.md': { folder: 'a' },
        'Q/T.md': { folder: 'a', number: '02' },
        'Q/W.md': { folder: 'ohne-feature', number: '01' }
      },
      sourceIds: { feature: { 'F-1': { folder: 'a' } }, ticket: { '007': { folder: 'a', number: '02' } } },
      lastNumbers: { a: 7, 'ohne-feature': 1, eigen: 1 },
      withoutFeatureFolder: 'ohne-feature'
    })
  })
})

describe('Nummern beim Schreiben', () => {
  const tickets = [
    { number: '03', partOf: undefined },
    { number: '04', partOf: '03' },
    { number: '05', partOf: '01' }
  ] as PlannedTicket[]

  it('bleiben, solange keine vergeben ist', () => {
    expect(renumberTickets(tickets, [1, 2])).toEqual(tickets)
  })

  it('rücken hinter die höchste vergebene, „Teil von“ zieht mit', () => {
    expect(renumberTickets(tickets, [1, 2, 4, 9]).map(({ number, partOf }) => [number, partOf])).toEqual([
      ['10', undefined],
      ['11', '10'],
      ['12', '01']
    ])
  })
})

describe('Vorschau', () => {
  it('zählt neue und wiederverwendete Epics, neue Features und Tickets; Listen höchstens 50 Pfade', () => {
    const many = Array.from({ length: 60 }, (_, index) => ({ path: `x/${index}.md`, text: 'ohne Typ' }))
    const plan = planImport({ files: [...files, ...many], mapping, existing: noExisting, labels }) as ImportPlan
    const preview = importPreview(plan)
    expect(preview.epics).toEqual({ fresh: 3, reused: 0 })
    expect(preview.features).toBe(7)
    expect(preview.tickets).toBe(plan.features.reduce((sum, { tickets }) => sum + tickets.length, 0))
    expect(preview.counts.skipped).toBe(67)
    expect(preview.lists.skipped).toHaveLength(MAX_PREVIEW_PATHS)
    expect(preview.lists['parent-not-found']).toEqual([
      'Backlog/PBI-120 Lesesaal buchen.md',
      'Backlog/PBI-130 Spielecke.md',
      'Fehler/Issue Ohne Zuhause.md'
    ])
  })

  it('listet Dateien mit ungültiger Frontmatter in einer eigenen Zeile', () => {
    const broken = { path: 'x/kaputt.md', text: '---\ntype: PBI\ntype: PBI\n---\n' }
    const plan = planImport({ files: [...files, broken], mapping, existing: noExisting, labels }) as ImportPlan
    expect(importPreview(plan).lists['invalid-frontmatter']).toEqual([
      'Formate/Doppelter Schlüssel.md',
      'Inbox/Kaputt.md',
      'x/kaputt.md'
    ])
  })
})
