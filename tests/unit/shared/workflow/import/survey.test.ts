import { describe, expect, it } from 'vitest'
import { defaultImportStatus, defaultTypeTarget, defaultImportFields } from '@src/shared/workflow/import/mapping'
import { surveyImport } from '@src/shared/workflow/import/survey'
import { defaultImportMapping, mappedStatusCounts } from '@src/shared/workflow/import/survey-model'
import { sourceFile } from './files.testutil'

describe('Typen und Status zählen', () => {
  const files = [
    sourceFile('a.md', { type: 'PBI', status: 'New' }),
    sourceFile('b.md', { type: 'PBI', status: '""' }),
    sourceFile('c.md', { type: 'PBI' }),
    sourceFile('d.md', { type: 'Feature', status: 'Removed' }),
    sourceFile('e.md', { type: 'Domain Card', status: 'Done' }),
    sourceFile('f.md', { status: 'New' }),
    { path: 'g.md', text: 'ohne Frontmatter' }
  ]

  it('ungültige Frontmatter zählt weder als Typ noch als „ohne Typ“; die Vorschau nennt sie eigens', () => {
    const survey = surveyImport([...files, { path: 'h.md', text: '---\ntype: PBI\ntype: Bug\n---\n' }])
    expect(survey.files).toBe(8)
    expect(survey.withoutType).toBe(2)
    expect(survey.types.find(({ value }) => value === 'PBI')?.count).toBe(3)
  })

  it('je Typ die Anzahl und je Typ die Status, leer als eigener Wert', () => {
    const survey = surveyImport(files)
    expect(survey.files).toBe(7)
    expect(survey.withoutType).toBe(2)
    expect(survey.types).toEqual([
      {
        value: 'PBI',
        count: 3,
        statuses: [
          { value: '', count: 2 },
          { value: 'New', count: 1 }
        ]
      },
      { value: 'Domain Card', count: 1, statuses: [{ value: 'Done', count: 1 }] },
      { value: 'Feature', count: 1, statuses: [{ value: 'Removed', count: 1 }] }
    ])
  })

  it('das Typfeld ist wählbar', () => {
    const survey = surveyImport([sourceFile('a.md', { art: 'Bug', type: 'PBI' })], {
      ...defaultImportFields,
      type: 'art'
    })
    expect(survey.types.map(({ value }) => value)).toEqual(['Bug'])
  })

  it('ungültige Feldnamen fallen auf die Vorgabe zurück, Leerraum außen zählt nicht', () => {
    const file = [sourceFile('a.md', { art: 'Bug', type: 'PBI' })]
    expect(surveyImport(file, { ...defaultImportFields, type: ' art ' }).types[0]?.value).toBe('Bug')
    expect(surveyImport(file, { ...defaultImportFields, type: '' }).types[0]?.value).toBe('PBI')
  })

  it('die Status der Tickets und Features folgen der Typ-Zuordnung', () => {
    const survey = surveyImport(files)
    const mapping = defaultImportMapping(survey)
    expect(mappedStatusCounts(survey, mapping)).toEqual([
      { value: '', count: 2 },
      { value: 'New', count: 1 },
      { value: 'Removed', count: 1 }
    ])
    const changed = { ...mapping, types: { ...mapping.types, 'Domain Card': { level: 'ticket' as const } } }
    expect(mappedStatusCounts(survey, changed)).toEqual([
      { value: '', count: 2 },
      { value: 'Done', count: 1 },
      { value: 'New', count: 1 },
      { value: 'Removed', count: 1 }
    ])
  })

  it('die Vorbelegung deckt alle gefundenen Typen und Status ab', () => {
    const mapping = defaultImportMapping(surveyImport(files))
    expect(mapping.types).toEqual({
      PBI: { level: 'ticket', ticketType: 'task' },
      'Domain Card': { level: 'skip' },
      Feature: { level: 'feature' }
    })
    expect(mapping.statuses).toEqual({ '': 'needs-triage', New: 'needs-triage', Removed: 'wontfix', Done: 'resolved' })
  })
})

describe('Vorbelegung nach dem Namen', () => {
  it.each([
    ['Epic', { level: 'epic' }],
    ['EPIC', { level: 'epic' }],
    ['feature', { level: 'feature' }],
    ['PBI', { level: 'ticket', ticketType: 'task' }],
    ['UserStory', { level: 'ticket', ticketType: 'task' }],
    ['story', { level: 'ticket', ticketType: 'task' }],
    ['Task', { level: 'ticket', ticketType: 'task' }],
    ['Issue', { level: 'ticket', ticketType: 'bug' }],
    ['BUG', { level: 'ticket', ticketType: 'bug' }],
    ['Domain Card', { level: 'skip' }],
    ['Documentation', { level: 'skip' }],
    ['constructor', { level: 'skip' }]
  ])('Typ `%s`', (type, target) => {
    expect(defaultTypeTarget(type)).toEqual(target)
  })

  it.each([
    ['Done', 'resolved'],
    ['closed', 'resolved'],
    ['Resolved', 'resolved'],
    ['Removed', 'wontfix'],
    ['Rejected', 'wontfix'],
    ['In Progress', 'claimed'],
    ['in  progress', 'claimed'],
    ['In Test', 'ready-for-human'],
    ['In Review', 'ready-for-human'],
    ['Ready', 'ready-for-agent'],
    ['New', 'needs-triage'],
    ['', 'needs-triage'],
    ['__proto__', 'needs-triage']
  ])('Status `%s`', (status, triage) => {
    expect(defaultImportStatus(status)).toBe(triage)
  })
})
