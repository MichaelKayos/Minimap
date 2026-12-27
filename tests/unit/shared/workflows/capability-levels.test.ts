// Rechtestufen gibt es nur an einer Stelle (workflows/80): Workflows und Texte nennen keine andere.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { capabilityLevel, capabilityProfileSchema } from '@src/shared/agent-provider'
import { workflowInspector as de } from '@src/shared/i18n/de/workflow-inspector'
import { workflowInspector as en } from '@src/shared/i18n/en/workflow-inspector'
import { workflowCanvas as deCanvas } from '@src/shared/i18n/de/workflow-canvas'
import { workflowCanvas as enCanvas } from '@src/shared/i18n/en/workflow-canvas'
import { readBpmn } from '@src/shared/workflows/bpmn/read'

const folder = join(import.meta.dirname, '../../../../.minimap/workflows')
const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.bpmn'))

it('kennt den alten Namen und sonst nur die drei Stufen', () => {
  expect(capabilityProfileSchema.options.map(capabilityLevel)).toEqual(capabilityProfileSchema.options)
  expect(capabilityLevel('edit')).toBe('workspace')
  expect(capabilityLevel('schreiben')).toBeUndefined()
  expect(capabilityLevel(undefined)).toBeUndefined()
})
it('nennt in beiden Sprachen genau die Stufen, die es gibt', () => {
  for (const { levels } of [de, en])
    expect(Object.keys(levels).toSorted()).toEqual(capabilityProfileSchema.options.toSorted())
})
it('nennt im Befund zu den Rechten nur Stufen aus der Auswahl', () => {
  for (const { fields, findings } of [deCanvas, enCanvas]) {
    const named = Array.from(findings.sessionRights.matchAll(/[„“"]([^„“”"]+)[“”"]/gu), ([, name]) => name)
    expect(named).toHaveLength(2)
    expect(Object.values(fields.levels)).toEqual(expect.arrayContaining(named))
  }
})
it.each(files)('nennt in %s nur Stufen, die es gibt', (name) => {
  const read = readBpmn(readFileSync(join(folder, name), 'utf8'))
  if ('reason' in read) throw new Error(read.reason)
  const { definition } = read
  const rights = [definition, ...definition.nodes].flatMap(({ settings }) => settings?.['rights'] ?? [])
  expect(rights.filter((value) => !capabilityLevel(value))).toEqual([])
})
