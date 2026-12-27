import { describe, expect, it } from 'vitest'
import { defaultImportFields, type ImportMapping } from '@src/shared/workflow/import/mapping'
import { MAX_EPICS } from '@src/shared/workflow/config'
import { planImport } from '@src/shared/workflow/import/plan'
import type { ImportPlan, PlannedImport } from '@src/shared/workflow/import/plan-model'
import type { ImportSourceFile } from '@src/shared/workflow/import/source'
import { labels, noExisting, sourceFile } from './files.testutil'

const mapping: ImportMapping = { fields: defaultImportFields, types: {}, statuses: {} }

function plan(files: ImportSourceFile[], existing = noExisting, use = mapping): ImportPlan {
  const result: PlannedImport = planImport({ files, mapping: use, existing, labels })
  if ('reason' in result) throw new Error(result.reason)
  return result
}

const feature = (result: ImportPlan, title: string) => result.features.find((one) => one.title === title)
const outcome = (result: ImportPlan, path: string) => result.outcomes.find((one) => one.path === path)?.outcome
const sum = (result: ImportPlan) => Object.values(result.counts).reduce((a, b) => a + b, 0)

describe('Import-Plan', () => {
  it('baut Epic, Feature und Ticket aus dem Elternfeld, nicht aus Ordnern', () => {
    const result = plan([
      sourceFile('x/Ausleihe.md', { type: 'Epic', description: 'Alles zur Ausleihe' }),
      sourceFile('y/Konto.md', { type: 'Feature', parent: '"[[Ausleihe]]"', description: 'Das Konto' }, 'Text'),
      sourceFile('z/Verl\u00e4ngern.md', { type: 'PBI', parent: '"[[Konto|Leserkonto]]"', 'pbl-id': 'PBI-1' }, 'Ticket')
    ])
    expect(result.epics).toEqual([
      {
        id: 'ausleihe',
        title: 'Ausleihe',
        description: 'Alles zur Ausleihe',
        isNew: true,
        sourcePaths: ['x/Ausleihe.md']
      }
    ])
    expect(result.features).toEqual([
      {
        folder: 'konto',
        title: 'Konto',
        description: 'Das Konto',
        epic: 'ausleihe',
        sunset: false,
        sourcePath: 'y/Konto.md',
        body: 'Text',
        origin: [
          { key: 'type', value: 'Feature' },
          { key: 'parent', value: '[[Ausleihe]]' }
        ],
        tickets: [
          {
            number: '01',
            title: 'Verl\u00e4ngern',
            description: '',
            ticketType: 'task',
            status: 'needs-triage',
            sourceId: 'PBI-1',
            sourcePath: 'z/Verl\u00e4ngern.md',
            body: 'Ticket',
            origin: [
              { key: 'type', value: 'PBI' },
              { key: 'parent', value: '[[Konto|Leserkonto]]' },
              { key: 'pbl-id', value: 'PBI-1' }
            ]
          }
        ]
      }
    ])
    expect(result.counts).toMatchObject({ epic: 1, feature: 1, ticket: 1 })
  })

  it('Ticket unter Ticket landet im Feature des obersten Ticket-Vorfahren mit „Teil von“', () => {
    const result = plan([
      sourceFile('F.md', { type: 'Feature' }),
      sourceFile('P.md', { type: 'PBI', parent: 'F', order: '2' }),
      sourceFile('S.md', { type: 'UserStory', parent: '"[[P]]"', order: '1' }),
      sourceFile('T.md', { type: 'UserStory', parent: '"[[S]]"' })
    ])
    const tickets = feature(result, 'F')?.tickets.map(({ number, title, partOf }) => ({ number, title, partOf }))
    expect(tickets).toEqual([
      { number: '01', title: 'S', partOf: '02' },
      { number: '02', title: 'P', partOf: undefined },
      { number: '03', title: 'T', partOf: '02' }
    ])
  })

  it('Feature unter Feature oder Ticket kommt ins nächste Epic darüber', () => {
    const result = plan([
      sourceFile('E.md', { type: 'Epic' }),
      sourceFile('F.md', { type: 'Feature', parent: 'E' }),
      sourceFile('P.md', { type: 'PBI', parent: 'F' }),
      sourceFile('G.md', { type: 'Feature', parent: 'P' }),
      sourceFile('H.md', { type: 'Feature', parent: 'G' }),
      sourceFile('I.md', { type: 'Feature', parent: 'Doku' }),
      sourceFile('Doku.md', { type: 'Documentation', parent: 'E' }),
      sourceFile('J.md', { type: 'Feature' })
    ])
    expect(result.features.map(({ title, epic }) => [title, epic])).toEqual([
      ['F', 'e'],
      ['G', 'e'],
      ['H', 'e'],
      ['I', 'e'],
      ['J', undefined]
    ])
  })

  it('Tickets ohne Feature kommen ins Feature „Ohne Feature“, auch unter einem Epic', () => {
    const result = plan([
      sourceFile('E.md', { type: 'Epic' }),
      sourceFile('a.md', { type: 'PBI', parent: 'E' }),
      sourceFile('b.md', { type: 'Bug' }),
      sourceFile('c.md', { type: 'Issue', parent: '"[[Gibt es nicht]]"' })
    ])
    const rest = result.features.at(-1)
    expect(rest).toMatchObject({
      folder: 'ohne-feature',
      title: 'Ohne Feature',
      sunset: false,
      bucket: 'without-feature'
    })
    expect(rest?.sourcePath).toBeUndefined()
    expect(rest?.tickets.map(({ title, ticketType }) => [title, ticketType])).toEqual([
      ['a', 'task'],
      ['b', 'bug'],
      ['c', 'bug']
    ])
    expect(result.counts).toMatchObject({ epic: 1, 'without-feature': 2, 'parent-not-found': 1 })
    expect(outcome(result, 'c.md')).toBe('parent-not-found')
  })

  it('ohne Tickets ohne Feature gibt es kein Feature „Ohne Feature“', () => {
    expect(plan([sourceFile('F.md', { type: 'Feature' })]).features.map(({ title }) => title)).toEqual(['F'])
  })

  it('doppelte Namen zählen eigens, ein Verweis darauf gilt als nicht gefunden', () => {
    const result = plan([
      sourceFile('a/Notizen.md', { type: 'Feature' }),
      sourceFile('b/Notizen.md', { type: 'Documentation' }),
      sourceFile('c/Spiel.md', { type: 'PBI', parent: '"[[Notizen]]"' })
    ])
    expect(outcome(result, 'a/Notizen.md')).toBe('duplicate-name')
    expect(outcome(result, 'b/Notizen.md')).toBe('skipped')
    expect(outcome(result, 'c/Spiel.md')).toBe('parent-not-found')
    expect(result.features.map(({ title, tickets }) => [title, tickets.length])).toEqual([
      ['Notizen', 0],
      ['Ohne Feature', 1]
    ])
    expect(sum(result)).toBe(3)
  })

  it('Zyklen hängen nicht und landen ohne Feature', () => {
    const result = plan([
      sourceFile('A.md', { type: 'PBI', parent: 'B' }),
      sourceFile('B.md', { type: 'PBI', parent: 'A' }),
      sourceFile('C.md', { type: 'PBI', parent: 'C' }),
      sourceFile('D.md', { type: 'Feature', parent: 'G' }),
      sourceFile('G.md', { type: 'Feature', parent: 'D' })
    ])
    expect(result.counts).toMatchObject({ feature: 2, 'without-feature': 3 })
    expect(result.features.at(-1)?.tickets.map(({ title, partOf }) => [title, partOf])).toEqual([
      ['A', undefined],
      ['B', undefined],
      ['C', undefined]
    ])
  })

  it('nummeriert je Feature nach `order` als Zahl, sonst nach Titel', () => {
    const result = plan([
      sourceFile('F.md', { type: 'Feature' }),
      sourceFile('b.md', { type: 'PBI', parent: 'F', title: 'Beta' }),
      sourceFile('a.md', { type: 'PBI', parent: 'F', title: 'alpha' }),
      sourceFile('z.md', { type: 'PBI', parent: 'F', order: '10' }),
      sourceFile('y.md', { type: 'PBI', parent: 'F', order: '9' }),
      sourceFile('x.md', { type: 'PBI', parent: 'F', order: 'bald' })
    ])
    expect(feature(result, 'F')?.tickets.map(({ number, title }) => `${number} ${title}`)).toEqual([
      '01 y',
      '02 z',
      '03 alpha',
      '04 Beta',
      '05 x'
    ])
  })

  it('Status und Ticket-Art folgen der Zuordnung; ein Feature mit wontfix wird sunset', () => {
    const custom: ImportMapping = {
      fields: defaultImportFields,
      types: { Anforderung: { level: 'ticket', ticketType: 'research' }, Thema: { level: 'feature' } },
      statuses: { Offen: 'ready-for-agent', Weg: 'wontfix' }
    }
    const result = plan(
      [
        sourceFile('T.md', { type: 'Thema', status: 'Weg' }),
        sourceFile('a.md', { type: 'Anforderung', parent: 'T', status: 'Offen' }),
        sourceFile('b.md', { type: 'Anforderung', parent: 'T', status: 'Done' })
      ],
      noExisting,
      custom
    )
    expect(feature(result, 'T')?.sunset).toBe(true)
    // Im eingestellten Feature wird das offene Ticket `wontfix` (siehe unten), das erledigte bleibt.
    expect(
      feature(result, 'T')?.tickets.map(({ ticketType, status, sunsetFrom }) => [ticketType, status, sunsetFrom])
    ).toEqual([
      ['research', 'wontfix', 'ready-for-agent'],
      ['research', 'resolved', undefined]
    ])
  })

  describe('mit vorhandenem Basisordner', () => {
    const existing = {
      featureFolders: ['konto', 'Konto-2', 'ohne-feature'],
      epics: [
        { id: 'ausleihe', title: 'Ausleihe vor Ort' },
        { id: 'programm', title: 'Veranstaltungen' }
      ],
      importedFrom: ['alt/Schon da.md']
    }

    it('Ordnernamen kollidieren nicht mit vorhandenen und untereinander', () => {
      const result = plan(
        [
          sourceFile('a/Konto.md', { type: 'Feature' }),
          sourceFile('b/Konto!.md', { type: 'Feature' }),
          sourceFile('c/???.md', { type: 'Feature' }),
          sourceFile('d/x.md', { type: 'PBI' })
        ],
        existing
      )
      expect(result.features.map(({ folder }) => folder)).toEqual(['konto-3', 'konto-4', 'feature', 'ohne-feature-2'])
    })

    it('gleiche Epics werden wiederverwendet, neue bekommen eine freie ID', () => {
      const result = plan(
        [
          sourceFile('a.md', { type: 'Epic', title: 'Ausleihe' }),
          sourceFile('b.md', { type: 'Epic', title: 'veranstaltungen' }),
          sourceFile('c.md', { type: 'Epic', title: 'Ausleihe digital' }),
          sourceFile('d/Ausleihe digital.md', { type: 'Epic' }),
          sourceFile('e.md', { type: 'Epic', title: 'Programm!' })
        ],
        existing
      )
      expect(result.epics).toEqual([
        { id: 'ausleihe', title: 'Ausleihe vor Ort', description: '', isNew: false, sourcePaths: ['a.md'] },
        { id: 'programm', title: 'Veranstaltungen', description: '', isNew: false, sourcePaths: ['b.md', 'e.md'] },
        {
          id: 'ausleihe-digital',
          title: 'Ausleihe digital',
          description: '',
          isNew: true,
          sourcePaths: ['c.md', 'd/Ausleihe digital.md']
        }
      ])
      expect(result.counts.epic).toBe(5)
    })

    it('schon importierte Quelldateien werden übersprungen und gezählt', () => {
      const result = plan(
        [sourceFile('alt/Schon da.md', { type: 'Feature' }), sourceFile('neu.md', { type: 'Feature' })],
        existing
      )
      expect(result.outcomes).toEqual([
        { path: 'alt/Schon da.md', outcome: 'already-imported' },
        { path: 'neu.md', outcome: 'feature' }
      ])
      expect(result.features.map(({ title }) => title)).toEqual(['neu'])
    })

    it('ein schon importierter Elternteil ist für die Suche durchlässig', () => {
      const result = plan(
        [
          sourceFile('E.md', { type: 'Epic' }),
          sourceFile('alt/Schon da.md', { type: 'Feature', parent: 'E' }),
          sourceFile('G.md', { type: 'Feature', parent: '"[[Schon da]]"' }),
          sourceFile('t.md', { type: 'PBI', parent: '"[[Schon da]]"' })
        ],
        existing
      )
      expect(feature(result, 'G')?.epic).toBe('e')
      expect(outcome(result, 't.md')).toBe('without-feature')
    })
  })

  describe('Teil-Import: ein früherer Import liegt schon im Basisordner', () => {
    const files = [
      sourceFile('E.md', { type: 'Epic', title: 'Ausleihe' }),
      sourceFile('K.md', { type: 'Feature', parent: 'E' }),
      sourceFile('P.md', { type: 'PBI', parent: 'K' }),
      sourceFile('S.md', { type: 'UserStory', parent: 'P' }),
      sourceFile('Neu.md', { type: 'PBI', parent: 'K' }),
      sourceFile('G.md', { type: 'Feature', parent: 'E' }),
      sourceFile('W.md', { type: 'Bug' })
    ]
    const earlier = {
      featureFolders: ['k', 'ohne-feature'],
      epics: [{ id: 'ausleihe', title: 'Ausleihe' }],
      importedFrom: ['E.md', 'K.md', 'P.md'],
      places: { 'K.md': { folder: 'k' }, 'P.md': { folder: 'k', number: '03' } },
      lastNumbers: { k: 4, 'ohne-feature': 2 },
      withoutFeatureFolder: 'ohne-feature'
    }

    it('Tickets eines schon importierten Features kommen in dessen Ordner, nach den vorhandenen Nummern', () => {
      const result = plan(files, earlier)
      const k = result.features.find(({ folder }) => folder === 'k')
      expect(k).toMatchObject({ existing: true, title: 'K' })
      expect(k?.tickets.map(({ number, title, partOf }) => [number, title, partOf])).toEqual([
        ['05', 'Neu', undefined],
        ['06', 'S', '03']
      ])
      expect(outcome(result, 'S.md')).toBe('ticket')
      expect(outcome(result, 'K.md')).toBe('already-imported')
    })

    it('ein schon importiertes Epic gibt seine ID weiter und entsteht nicht noch einmal', () => {
      const result = plan(files, earlier)
      expect(result.epics).toEqual([])
      expect(feature(result, 'G')?.epic).toBe('ausleihe')
    })

    it('der Ordner „Ohne Feature“ des früheren Imports wird weiter genutzt', () => {
      const result = plan(files, earlier)
      const rest = result.features.find(({ title }) => title === 'Ohne Feature')
      expect(rest).toMatchObject({ folder: 'ohne-feature', existing: true })
      expect(rest?.tickets.map(({ number }) => number)).toEqual(['03'])
      expect(result.features.map(({ folder }) => folder)).toEqual(['g', 'k', 'ohne-feature'])
    })

    it('ohne bekannten Ordner bleibt das schon importierte Feature durchlässig', () => {
      const result = plan(files, { ...earlier, places: {}, withoutFeatureFolder: undefined })
      expect(outcome(result, 'Neu.md')).toBe('without-feature')
      expect(result.features.at(-1)?.folder).toBe('ohne-feature-2')
    })

    it('ein zweiter Import ohne neue Dateien plant nichts', () => {
      const all = files.map(({ path }) => path)
      const result = plan(files, { ...earlier, importedFrom: all })
      expect(result.features).toEqual([])
      expect(result.epics).toEqual([])
      expect(result.counts['already-imported']).toBe(files.length)
    })
  })

  it('Ergebnis statt Ausnahme: keine Dateien oder ungültige Zuordnung', () => {
    expect(planImport({ files: [], mapping, existing: noExisting, labels })).toEqual({ reason: 'no-files' })
    const files = [sourceFile('a.md', { type: 'PBI' })]
    const broken = [
      { ...mapping, fields: { ...defaultImportFields, type: ' ' } },
      { ...mapping, types: { PBI: { level: 'stufe' } } },
      { ...mapping, statuses: { New: 'offen' } },
      null
    ] as unknown as ImportMapping[]
    for (const one of broken) {
      expect(planImport({ files, mapping: one, existing: noExisting, labels })).toEqual({ reason: 'invalid-mapping' })
    }
  })

  it('Feldnamen mit Leerraum außen gelten wie ohne', () => {
    const spaced = { ...mapping, fields: { ...defaultImportFields, type: ' type ', parent: 'parent ' } }
    const result = plan(
      [sourceFile('F.md', { type: 'Feature' }), sourceFile('a.md', { type: 'PBI', parent: 'F' })],
      noExisting,
      spaced
    )
    expect(result.counts).toMatchObject({ feature: 1, ticket: 1 })
  })

  it('hängt nicht von der Reihenfolge der Dateien ab', () => {
    const files = [
      sourceFile('E.md', { type: 'Epic' }),
      sourceFile('F.md', { type: 'Feature', parent: 'E' }),
      sourceFile('a.md', { type: 'PBI', parent: 'F' }),
      sourceFile('b.md', { type: 'PBI' })
    ]
    expect(plan([...files].reverse())).toEqual(plan(files))
  })

  it('source_id erkennt eine Datei unter anderem Pfad, je Stufe getrennt; ohne Kennung zählt nur der Pfad', () => {
    const earlier = {
      ...noExisting,
      featureFolders: ['konto'],
      importedFrom: ['Konto.md', 'Verlängern.md'],
      places: { 'Konto.md': { folder: 'konto' }, 'Verlängern.md': { folder: 'konto', number: '01', file: '01-v.md' } },
      sourceIds: { feature: { 'F-1': { folder: 'konto' } }, ticket: { 'PBI-1': { folder: 'konto', number: '01' } } },
      lastNumbers: { konto: 1 }
    }
    const result = plan(
      [
        sourceFile('Vault/Features/Konto.md', { type: 'Feature', 'pbl-id': 'F-1' }),
        sourceFile('Vault/Backlog/Verlängern.md', { type: 'PBI', parent: '"[[Konto]]"', 'pbl-id': 'PBI-1' }),
        sourceFile('Vault/Backlog/Neu.md', { type: 'PBI', parent: '"[[Konto]]"', id: 'F-1' }),
        sourceFile('Vault/Backlog/Ohne.md', { type: 'PBI', parent: '"[[Konto]]"' })
      ],
      earlier
    )
    expect(outcome(result, 'Vault/Features/Konto.md')).toBe('already-imported')
    expect(outcome(result, 'Vault/Backlog/Verlängern.md')).toBe('already-imported')
    // Dieselbe Kennung an einem Feature macht kein Ticket zu einem schon importierten.
    expect(outcome(result, 'Vault/Backlog/Neu.md')).toBe('ticket')
    expect(outcome(result, 'Vault/Backlog/Ohne.md')).toBe('ticket')
    expect(
      result.features.map(({ folder, existing, tickets }) => ({ folder, existing, n: tickets.map((t) => t.number) }))
    ).toEqual([{ folder: 'konto', existing: true, n: ['02', '03'] }])
  })

  it('über MAX_EPICS: überzählige Epics entstehen nicht, ihre Features stehen ohne Epic', () => {
    const full = Array.from({ length: MAX_EPICS - 1 }, (_, n) => ({ id: `alt-${n}`, title: `Alt ${n}` }))
    const result = plan(
      [
        sourceFile('A.md', { type: 'Epic' }),
        sourceFile('B.md', { type: 'Epic' }),
        sourceFile('FA.md', { type: 'Feature', parent: '"[[A]]"' }),
        sourceFile('FB.md', { type: 'Feature', parent: '"[[B]]"' })
      ],
      { ...noExisting, epics: full }
    )
    expect(result.epics.map(({ id }) => id)).toEqual(['a'])
    expect(result.overflowEpics.map(({ id }) => id)).toEqual(['b'])
    expect(feature(result, 'FA')?.epic).toBe('a')
    expect(feature(result, 'FB')?.epic).toBeUndefined()
  })

  it('Tickets eines eingestellten Features werden wontfix mit sunset_from, wie beim Einstellen auf dem Board', () => {
    const result = plan([
      sourceFile('F.md', { type: 'Feature', status: 'Removed' }),
      sourceFile('A.md', { type: 'PBI', parent: '"[[F]]"', status: 'In Progress' }),
      sourceFile('B.md', { type: 'PBI', parent: '"[[F]]"', status: 'Done' }),
      sourceFile('C.md', { type: 'PBI', parent: '"[[F]]"', status: 'Rejected' })
    ])
    const tickets = feature(result, 'F')?.tickets.map(({ title, status, sunsetFrom }) => ({
      title,
      status,
      sunsetFrom
    }))
    expect(tickets).toEqual([
      { title: 'A', status: 'wontfix', sunsetFrom: 'claimed' },
      { title: 'B', status: 'resolved', sunsetFrom: undefined },
      { title: 'C', status: 'wontfix', sunsetFrom: undefined }
    ])
  })

  it('ungültige Frontmatter ist ein eigener Ausgang, nicht „ohne Typ“; die Summe bleibt die Dateizahl', () => {
    const files = [
      sourceFile('gut.md', { type: 'PBI' }),
      { path: 'doppelt.md', text: '---\ntype: PBI\ntype: Feature\n---\nText' },
      { path: 'kaputt.md', text: '---\ntype: [PBI\n---\nText' },
      { path: 'ohne.md', text: 'Nur Text' }
    ]
    const result = plan(files)
    expect(outcome(result, 'doppelt.md')).toBe('invalid-frontmatter')
    expect(outcome(result, 'kaputt.md')).toBe('invalid-frontmatter')
    expect(outcome(result, 'ohne.md')).toBe('skipped')
    expect(result.counts['invalid-frontmatter']).toBe(2)
    expect(sum(result)).toBe(files.length)
  })
})
