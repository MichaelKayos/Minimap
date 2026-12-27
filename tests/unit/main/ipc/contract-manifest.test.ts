import { writeFileSync } from 'node:fs'
import type { JsonSchema } from '@valibot/to-json-schema'
import { describe, expect, it } from 'vitest'
import { contractEntries } from '@src/shared/contract'
import { contractManifest } from '@src/shared/contract/manifest'

describe('Manifest des Vertrags in JSON Schema (architecture/66)', () => {
  // Ohne feste Zahl (architecture/95): Jeder Eintrag des Vertrags lässt sich umwandeln, gleich wie viele es sind.
  it('entsteht für jeden Eintrag des Vertrags, jeder Kanal einmal', () => {
    const manifest = contractManifest()

    expect(contractEntries.length).toBeGreaterThan(100)
    expect(Object.keys(manifest).sort()).toEqual(contractEntries.map((entry) => entry.channel).sort())
    for (const [channel, entry] of Object.entries(manifest)) {
      expect
        .soft(entry.kind === 'event' ? entry.input : entry.input?.$schema, channel)
        .toBe(entry.kind === 'event' ? undefined : 'http://json-schema.org/draft-07/schema#')
      expect
        .soft(entry.kind === 'message' ? entry.output : entry.output?.$schema, channel)
        .toBe(entry.kind === 'message' ? undefined : 'http://json-schema.org/draft-07/schema#')
    }
    const file = process.env['MINIMAP_MANIFEST']
    if (file) writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  })

  it('beschreibt ein Ergebnis mit seinem Aufbau, nicht nur als Objekt', () => {
    const { output } = contractManifest()['clipboard.read-paste'] ?? {}

    expect(output?.oneOf).toHaveLength(4)
    expect(output?.oneOf?.[2]).toMatchObject({
      type: 'object',
      required: ['kind', 'paths'],
      properties: { paths: { type: 'array' } }
    })
  })

  describe('Anordnungen im Vertragsmanifest (app-rahmen/56)', () => {
    const layoutShape = () => ({
      type: 'object',
      required: ['root', 'active'],
      properties: { root: { $ref: expect.any(String) }, active: { type: 'integer' }, fixed: { const: true } }
    })
    /** Die gemerkten Tabs (app-rahmen/95), in denen die Anordnungen stehen. */
    const tabsShape = () => ({
      type: 'object',
      required: ['version', 'tabs', 'front'],
      properties: { version: { const: 2 }, tabs: { type: 'array' }, front: { type: 'integer' } }
    })
    const object = (schema: JsonSchema | boolean | undefined): JsonSchema | undefined =>
      typeof schema === 'object' ? schema : undefined

    it('beschreibt app.set-layout mit den Tabs und ihren Anordnungen', () => {
      const { input, output } = contractManifest()['app.set-layout'] ?? {}
      const nullableLayout = { anyOf: [tabsShape(), { type: 'null' }] }
      expect(input).toMatchObject({
        anyOf: [
          nullableLayout,
          {
            type: 'object',
            required: ['layout', 'ifStored'],
            properties: { layout: nullableLayout, ifStored: tabsShape() }
          }
        ]
      })
      expect(output).toMatchObject({ enum: ['stored', 'superseded', 'failed'] })
      expect(Object.values(input?.$defs ?? {})).toContainEqual(
        expect.objectContaining({
          oneOf: expect.arrayContaining([
            expect.objectContaining({
              required: ['kind'],
              properties: expect.objectContaining({ kind: { const: 'pane' }, content: expect.any(Object) })
            })
          ])
        })
      )
    })

    it('beschreibt app.layout mit den gemerkten Tabs, einem alten Eintrag und Anordnungen darin', () => {
      const output = contractManifest()['app.layout']?.output
      expect(output).toMatchObject({
        anyOf: [
          { type: 'null' },
          { const: 'unavailable' },
          { properties: { tabs: tabsShape(), legacy: { const: true }, incomplete: { const: true } } }
        ]
      })
      expect(JSON.stringify(output)).toContain(JSON.stringify(layoutShape().required))
    })

    it('beschreibt app.change-workspace mit der Anordnung einer Vorlage', () => {
      const input = contractManifest()['app.change-workspace']?.input
      const changes = object(input?.oneOf?.[0])
      const create = object(changes?.oneOf?.[0])
      const preset = object(create?.properties?.['preset'])
      expect(preset?.properties?.['layout']).toMatchObject(layoutShape())
    })

    it('beschreibt app.workspace-library mit den Anordnungen der gespeicherten Ansichten', () => {
      expect(contractManifest()['app.workspace-library']?.output?.oneOf?.[0]).toMatchObject({
        properties: { library: { properties: { views: { items: { properties: { layout: layoutShape() } } } } } }
      })
    })
  })
  it('führt den Zähler revision in den Ständen von Sessions, Board und Explorer (architecture/82)', () => {
    const manifest = contractManifest()

    for (const channel of ['sessions.changed', 'workflow.snapshot', 'explorer.listing']) {
      expect.soft(manifest[channel]?.output?.required, channel).toContain('revision')
    }
    expect(manifest['sessions.list']?.output?.required).toEqual(['revision', 'sessions'])
  })
})
