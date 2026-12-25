import { describe, expect, it } from 'vitest'
import { missingFields, nextVersion, patchTrigger, withInputs } from '@src/shared/workflows/autopilots/form'
import { newestPublished } from '@src/shared/workflows/newest-version'
import type { Trigger } from '@src/shared/workflows/triggers'
import { workflow } from '@tests/support/autopilot-world'

const moved: Trigger = { kind: 'event', event: 'ticket.moved' }
const fields = (...startFields: object[]) => ({ ...workflow('W'), settings: { startFields } })

describe('Eingaben aus dem Ereignis', () => {
  it('ordnet gleichnamige zu, behält passende und löst fremde', () => {
    const source = fields({ name: 'ticket', type: 'string' }, { name: 'ziel', type: 'string' })
    expect(withInputs({ ...moved, inputs: { ziel: 'to', alt: 'from' } }, source)).toEqual({
      ...moved,
      inputs: { ticket: 'ticket', ziel: 'to' }
    })
    expect(withInputs({ ...moved, inputs: { ziel: 'gibtEsNicht' } }, workflow('W'))).toEqual(moved)
  })

  it('nennt Pflichtfelder, die niemand füllt', () => {
    const source = fields(
      { name: 'ticket', type: 'string', required: true },
      { name: 'ziel', type: 'string', required: true },
      { name: 'ort', type: 'string', required: true, default: 'hier' },
      { name: 'frei', type: 'string' }
    )
    expect(missingFields({ source, trigger: withInputs(moved, source) })).toEqual(['ziel'])
    expect(missingFields({ source, trigger: { kind: 'git' } })).toEqual(['ticket', 'ziel'])
  })

  it('behält den Auslöser, wenn ein Filter nicht zum Ereignis passt', () => {
    expect(patchTrigger(moved, { where: { to: 'done' } })).toEqual({ ...moved, where: { to: 'done' } })
    expect(patchTrigger(moved, { where: { unbekannt: 'x' } })).toEqual(moved)
  })
})

it.each([
  ['v9', 'v10'],
  ['1.4', '1.5'],
  ['2026-12-23', '2026-12-24'],
  ['final', 'final-2']
])('nennt nach der Fassung %s die nächste %s, und sie ist die neueste', (version, next) => {
  const entry = (name: string) => ({
    id: 'a',
    name: 'a',
    file: name,
    revision: '1',
    version: name,
    archived: false,
    preview: { nodes: [], flows: [] }
  })
  const items = [entry('0'), entry(version)]
  expect(nextVersion(items, 'a')).toBe(next)
  expect(newestPublished([...items, entry(next)], 'a')?.version).toBe(next)
})
