import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contractEntries } from '../../../../src/shared/contract'
import { contractManifest } from '../../../support/contract-manifest'

describe('Manifest des Vertrags in JSON Schema (technik/125)', () => {
  // Ohne feste Zahl (technik/172): Jeder Eintrag des Vertrags lässt sich umwandeln, gleich wie viele es sind.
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

  it('führt den Zähler revision in den Ständen von Sessions, Board und Explorer (technik/149)', () => {
    const manifest = contractManifest()

    for (const channel of ['sessions.changed', 'workflow.snapshot', 'explorer.listing']) {
      expect.soft(manifest[channel]?.output?.required, channel).toContain('revision')
    }
    expect(manifest['sessions.list']?.output?.required).toEqual(['revision', 'sessions'])
  })
})
