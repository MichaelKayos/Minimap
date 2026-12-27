import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { workflowImport } from '@src/shared/contract/workflow-import'
import {
  boundedImportMappingSchema,
  defaultImportFields,
  MAX_IMPORT_VALUES,
  trimmedFields
} from '@src/shared/workflow/import/mapping'
import { settingsSchema } from '@src/shared/settings'

describe('Zuordnung mit Grenzen (Vertrag und Einstellungen)', () => {
  const mapping = { fields: { ...defaultImportFields, type: ' kind ' }, types: {}, statuses: {} }

  it('formt nicht um: Leerraum bleibt im Schema, getrimmt wird beim Lesen', () => {
    expect(v.parse(boundedImportMappingSchema, mapping).fields.type).toBe(' kind ')
    expect(trimmedFields({ ...mapping.fields, title: '  ', sourceId: [' id ', ' '] })).toMatchObject({
      type: 'kind',
      title: 'title',
      sourceId: ['id']
    })
  })

  it('mehr als MAX_IMPORT_VALUES Typen nimmt weder das Schema noch der Vertrag', () => {
    const types = Object.fromEntries(
      Array.from({ length: MAX_IMPORT_VALUES + 1 }, (_, n) => [`T${n}`, { level: 'skip' as const }])
    )
    expect(v.safeParse(boundedImportMappingSchema, { ...mapping, types }).success).toBe(false)
    expect(v.safeParse(workflowImport.preview.input, { token: 't', mapping: { ...mapping, types } }).success).toBe(
      false
    )
  })

  it('die Einstellungen nehmen dieselbe Zuordnung', () => {
    const parsed = v.safeParse(settingsSchema, { requirementsImport: { 'C:/x': mapping } })
    expect(parsed.success && parsed.output.requirementsImport['C:/x']).toEqual(mapping)
  })
})
