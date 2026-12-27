import { describe, expect, it } from 'vitest'
import type { StudioEntry } from '@src/shared/studio/model'
import { deletePlan, deleteTarget } from '@src/renderer/src/studio/design-system-delete'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'

const prototype = (id: string, fields: Partial<Editable> = {}): Editable => ({
  kind: 'editable',
  file: `.minimap/studio/prototypes/${id}.json`,
  version: `v-${id.slice(-2)}`,
  id,
  name: id,
  createdAt: '2026-12-18T09:00:00.000Z',
  source: null,
  openNotes: 0,
  ...fields
})

describe('Designsystem löschen: Plan und Vorbelegung (design-systems/12, D15)', () => {
  it('nennt die verknüpften Prototypen mit ihrem Stand, nach Namen, und die Datei des Designsystems', () => {
    const entries: StudioEntry[] = [
      prototype('pr-01m9k00000000000aa', {
        prototypeKind: 'design-system',
        designSystem: { id: marketing, guidanceHash: null }
      }),
      prototype('pr-01m9k00000000000ab', { name: 'Rechnungen', designSystem: { id: marketing, guidanceHash: 'h' } }),
      prototype('pr-01m9k00000000000ac', { name: 'Angebote', designSystem: { id: marketing, guidanceHash: null } }),
      prototype('pr-01m9k00000000000ad', { name: 'Kunden', designSystem: { id: portal, guidanceHash: null } }),
      { kind: 'newer', file: 'x', version: 'v', id: 'pr-01m9k00000000000ae', schemaVersion: 9, openNotes: 0 }
    ]
    expect(deletePlan(entries, marketing)).toEqual({
      record: { prototype: 'pr-01m9k00000000000aa', version: 'v-aa' },
      affected: [
        { prototype: 'pr-01m9k00000000000ac', version: 'v-ac', name: 'Angebote' },
        { prototype: 'pr-01m9k00000000000ab', version: 'v-ab', name: 'Rechnungen' }
      ]
    })
    expect(deletePlan(entries, 'ds-01m9ka00000000000z')).toEqual({ record: null, affected: [] })
  })

  it('belegt den Standard vor, nie das zu löschende; sonst das erste andere, ohne andere „Keins“', () => {
    const others = [{ id: portal }, { id: 'ds-01m9ka00000000000c' }]
    expect(deleteTarget(others, 'ds-01m9ka00000000000c', marketing)).toBe('ds-01m9ka00000000000c')
    expect(deleteTarget(others, marketing, marketing)).toBe(portal)
    expect(deleteTarget(others, null, marketing)).toBe(portal)
    expect(deleteTarget([{ id: marketing }], marketing, marketing)).toBeNull()
    expect(deleteTarget([], null, marketing)).toBeNull()
  })
})
