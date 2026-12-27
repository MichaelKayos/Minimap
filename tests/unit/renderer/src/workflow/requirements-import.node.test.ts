import { describe, expect, it } from 'vitest'
import { defaultImportFields, type ImportMapping } from '@src/shared/workflow/import/mapping'
import type { ImportPreview } from '@src/shared/workflow/import/preview'
import type { ImportSurvey } from '@src/shared/workflow/import/survey-model'
import {
  canImport,
  canPreview,
  emptyImportView,
  fieldsSummary,
  importResultOf,
  importStatusRows,
  importTypeRows,
  previewProblems,
  rememberedMapping,
  withField,
  withStatus,
  withTicketType,
  withTypeLevel,
  type ImportDialogView
} from '@src/renderer/src/workflow/requirements-import'
import { importPreview } from './requirements-import.testutil'

const survey: ImportSurvey = {
  fields: defaultImportFields,
  files: 12,
  withoutType: 2,
  types: [
    {
      value: 'PBI',
      count: 6,
      statuses: [
        { value: 'New', count: 4 },
        { value: 'Done', count: 2 }
      ]
    },
    { value: 'Feature', count: 2, statuses: [{ value: 'New', count: 2 }] },
    { value: 'Issue', count: 1, statuses: [{ value: '', count: 1 }] },
    { value: 'Epic', count: 1, statuses: [] }
  ]
}

const mapping: ImportMapping = {
  fields: defaultImportFields,
  types: {
    PBI: { level: 'ticket', ticketType: 'task' },
    Feature: { level: 'feature' },
    Issue: { level: 'ticket', ticketType: 'bug' },
    Epic: { level: 'epic' }
  },
  statuses: { New: 'needs-triage', Done: 'resolved', '': 'needs-triage' }
}

const preview = (over: Partial<ImportPreview> = {}): ImportPreview =>
  importPreview({ epics: { fresh: 1, reused: 0 }, features: 2, tickets: 7, ...over })

const mappingView = (over: Partial<ImportDialogView> = {}): ImportDialogView => ({
  ...emptyImportView(),
  phase: { kind: 'mapping' },
  source: { name: 'Anforderungen', files: 12, skipped: [] },
  survey,
  mapping,
  ...over
})

describe('Zeilen der Typen und Status (workflow-board/62)', () => {
  it('nennt jeden Typ mit Stufe und Art, die Dateien ohne Typ zuletzt und immer „Nicht importieren“', () => {
    expect(importTypeRows(survey, mapping)).toEqual([
      { key: 'PBI', value: 'PBI', count: 6, level: 'ticket', ticketType: 'task' },
      { key: 'Feature', value: 'Feature', count: 2, level: 'feature', ticketType: 'task' },
      { key: 'Issue', value: 'Issue', count: 1, level: 'ticket', ticketType: 'bug' },
      { key: 'Epic', value: 'Epic', count: 1, level: 'epic', ticketType: 'task' },
      { key: '', value: null, count: 2, level: 'skip', ticketType: 'task' }
    ])
  })

  it('nimmt für einen Typ ohne Wahl die Vorbelegung', () => {
    const rows = importTypeRows(survey, { ...mapping, types: {} })
    expect(rows.map(({ level }) => level)).toEqual(['ticket', 'feature', 'ticket', 'epic', 'skip'])
  })

  it('zählt die Status der Typen, die auf Ticket oder Feature fallen, und folgt der Typ-Zuordnung', () => {
    expect(importStatusRows(survey, mapping)[0]).toEqual({ value: 'New', count: 6, status: 'needs-triage' })
    const featureSkipped = withTypeLevel(mapping, 'Feature', 'skip')
    expect(importStatusRows(survey, featureSkipped)).toEqual([
      { value: 'New', count: 4, status: 'needs-triage' },
      { value: 'Done', count: 2, status: 'resolved' },
      { value: '', count: 1, status: 'needs-triage' }
    ])
  })
})

describe('Änderungen an der Zuordnung', () => {
  it('setzt Stufe, Art und Status, ohne die anderen Werte zu ändern', () => {
    expect(withTypeLevel(mapping, 'Epic', 'skip').types['Epic']).toEqual({ level: 'skip' })
    expect(withTypeLevel(mapping, 'Feature', 'ticket').types['Feature']).toEqual({
      level: 'ticket',
      ticketType: 'task'
    })
    expect(withTicketType(mapping, 'PBI', 'research').types['PBI']).toEqual({ level: 'ticket', ticketType: 'research' })
    expect(withStatus(mapping, 'Done', 'wontfix').statuses).toEqual({ ...mapping.statuses, Done: 'wontfix' })
    expect(mapping.types['Epic']).toEqual({ level: 'epic' })
  })

  it('nimmt einen Feldnamen ohne Leerraum außen, keinen leeren und keinen unveränderten', () => {
    expect(withField(mapping.fields, 'type', '  kind ')).toEqual({ ...defaultImportFields, type: 'kind' })
    expect(withField(mapping.fields, 'type', '   ')).toBeUndefined()
    expect(withField(mapping.fields, 'type', 'type')).toBeUndefined()
  })

  it('fasst die Felder zugeklappt in ihrer Reihenfolge zusammen', () => {
    expect(fieldsSummary(defaultImportFields)).toBe('type · parent · status · title · description · order')
  })
})

describe('Gemerkte Zuordnung (Spec Entscheidung 11)', () => {
  it('übernimmt gemerkte Typen und Status nur, wenn sie in der neuen Übersicht vorkommen', () => {
    const remembered: ImportMapping = {
      fields: { ...defaultImportFields, title: 'name' },
      types: { PBI: { level: 'skip' }, Story: { level: 'ticket', ticketType: 'task' } },
      statuses: { Done: 'wontfix', Gone: 'resolved' }
    }
    const merged = rememberedMapping(mapping, survey, remembered)
    expect(merged.fields).toEqual(mapping.fields)
    expect(merged.types).toEqual({ ...mapping.types, PBI: { level: 'skip' } })
    expect(merged.statuses).toEqual({ ...mapping.statuses, Done: 'wontfix' })
  })

  it('lässt die Vorbelegung ohne gemerkte Zuordnung stehen', () => {
    expect(rememberedMapping(mapping, survey, undefined)).toEqual(mapping)
  })
})

describe('Vorschau und Knöpfe (Spec Entscheidung 10)', () => {
  it('zeigt Problemzeilen nur mit Anzahl, höchstens zehn Dateien und den Rest aus der Zählung', () => {
    const files = Array.from({ length: 50 }, (_, at) => `Inbox/PBI-${at}.md`)
    const problems = previewProblems(
      preview({
        counts: { ...preview().counts, 'without-feature': 73, 'duplicate-name': 2 },
        lists: { ...preview().lists, 'without-feature': files, 'duplicate-name': ['a/X.md', 'b/X.md'] }
      })
    )
    expect(problems).toEqual([
      { kind: 'duplicate-name', count: 2, files: ['a/X.md', 'b/X.md'], rest: 0 },
      { kind: 'without-feature', count: 73, files: files.slice(0, 10), rest: 63 }
    ])
  })

  it('gibt „Vorschau“ frei, sobald gelesen ist, nichts aussteht und keine frische Vorschau steht', () => {
    expect(canPreview(mappingView())).toBe(true)
    expect(canPreview(mappingView({ pending: true }))).toBe(false)
    expect(canPreview(mappingView({ preview: preview() }))).toBe(false)
    expect(canPreview(emptyImportView())).toBe(false)
  })

  it('gibt „Importieren“ erst mit frischer Vorschau frei, die etwas schreibt', () => {
    expect(canImport(mappingView())).toBe(false)
    expect(canImport(mappingView({ preview: preview() }))).toBe(true)
    const nothing = preview({ epics: { fresh: 0, reused: 3 }, features: 0, tickets: 0 })
    expect(canImport(mappingView({ preview: nothing }))).toBe(false)
    expect(
      canImport(mappingView({ preview: preview({ epics: { fresh: 1, reused: 0 }, features: 0, tickets: 0 }) }))
    ).toBe(true)
    expect(canImport(mappingView({ preview: preview(), phase: { kind: 'writing', done: 0, total: 9 } }))).toBe(false)
  })
})

describe('Ergebnis', () => {
  it('zählt angelegte Dateien je Stufe aus ihren Pfaden und nennt die gescheiterten', () => {
    const result = importResultOf({
      epics: ['tischplan'],
      created: ['.scratch/kasse/spec.md', '.scratch/kasse/issues/01-beleg.md', '.scratch/kasse/issues/02-trinkgeld.md'],
      failed: [{ entry: '.scratch/reservierung/spec.md', reason: 'exists' }]
    })
    expect(result).toEqual({
      created: 3,
      epics: 1,
      features: 1,
      tickets: 2,
      failed: [{ entry: '.scratch/reservierung/spec.md', reason: 'exists' }]
    })
  })
})
