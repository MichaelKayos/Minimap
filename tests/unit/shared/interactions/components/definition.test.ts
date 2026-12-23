// Ticket 59: die reine Prüfung einer Definition ohne MCP. Feste Form für gleichbedeutende Definitionen und dass das
// Schema in der Werkzeugliste als JSON Schema darstellbar bleibt.
import release from '@fixtures/agent-driven-interactions/components/release-check.json'
import { toJsonSchema } from '@valibot/to-json-schema'
import { describe, expect, it } from 'vitest'
import { componentDefinitionSchema, readDefinition } from '@src/shared/interactions/components/definition'

describe('Definition einer eigenen Komponente (Ticket 59)', () => {
  it('liest die Beispieldefinition unverändert', () => {
    expect(readDefinition(release.definition)).toEqual({ definition: release.definition })
  })

  it('lässt `optional: false` weg und behält `optional: true`', () => {
    const [decision, reason, todo] = release.definition.fields
    const read = readDefinition({ ...release.definition, fields: [{ ...decision, optional: false }, reason, todo] })
    expect(read).toEqual({ definition: release.definition })
  })

  it('setzt den Pfad der Eingabe vor den Feldpfad', () => {
    const doubled = { ...release.definition, fields: [release.definition.fields[1], release.definition.fields[1]] }
    expect(readDefinition(doubled, '/definition')).toEqual({
      reason: 'invalid_input',
      path: '/definition/fields/1/id',
      rule: 'unique_ids'
    })
    expect(readDefinition('kein Objekt')).toMatchObject({ reason: 'invalid_input', path: '', rule: 'wrong_type' })
  })

  it('bleibt als JSON Schema für die Werkzeugliste darstellbar', () => {
    const schema = toJsonSchema(componentDefinitionSchema, {
      typeMode: 'input',
      errorMode: 'throw',
      ignoreActions: ['brand', 'check', 'safe_integer', 'iso_timestamp']
    })
    expect(schema).toMatchObject({ additionalProperties: false, required: ['id', 'version', 'title', 'fields'] })
  })
})
