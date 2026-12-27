import { describe, expect, it } from 'vitest'
import type { DesignSystemEntry } from '@src/shared/studio/design-systems-model'
import type { StudioEntry } from '@src/shared/studio/model'
import {
  designSystemNotice,
  designSystemRows,
  visibleDesignSystems,
  type DesignSystemRow
} from '@src/renderer/src/studio/design-system-rows'
import { session } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'

const system = (id: string, fields: Partial<DesignSystemEntry> = {}): DesignSystemEntry => ({
  id,
  folder: `.minimap/studio/design-systems/${id}`,
  hasPreview: true,
  ...fields
})

const prototype = (id: string, fields: Partial<Editable> = {}): Editable => ({
  kind: 'editable',
  file: `.minimap/studio/prototypes/${id}.json`,
  version: 'v1',
  id,
  name: id,
  createdAt: '2026-12-18T09:00:00.000Z',
  source: null,
  openNotes: 0,
  ...fields
})

const record = (id: string, designSystem: string, fields: Partial<Editable> = {}) =>
  prototype(id, { prototypeKind: 'design-system', designSystem: { id: designSystem, guidanceHash: null }, ...fields })

describe('Zeilen des Abschnitts „Designsysteme“ (design-systems/05, D36)', () => {
  it('zeigt Session mit Statuswort aus der Datei des Designsystems, geänderte und verknüpfte Prototypen', () => {
    const entries = [
      record('pr-01m9k00000000000aa', portal, { session: sid('s-1') }),
      prototype('pr-01m9k00000000000ab', { designSystem: { id: portal, guidanceHash: 'alt' } }),
      prototype('pr-01m9k00000000000ac', { designSystem: { id: portal, guidanceHash: 'neu' } }),
      prototype('pr-01m9k00000000000ad', { designSystem: { id: portal, guidanceHash: null } }),
      prototype('pr-01m9k00000000000ae')
    ]
    const [row] = designSystemRows(
      { default: portal, systems: [system(portal, { name: 'Kundenportal', guidanceHash: 'neu' })] },
      entries,
      [session({ id: 's-1', title: 'Portal pflegen', status: 'needs-you' })]
    )
    expect(row).toMatchObject({
      id: portal,
      name: 'Kundenportal',
      isDefault: true,
      recordId: 'pr-01m9k00000000000aa',
      session: 'Portal pflegen',
      status: 'needs-you',
      statusWord: expect.any(String),
      hasSession: true,
      linked: 3,
      changed: 2
    })
  })

  it('zählt „Tokens warten“ aus dem Stand, auch neben „geändert“ (design-systems/08, D23)', () => {
    const entries = [
      prototype('pr-01m9k00000000000ab', { designSystem: { id: portal, guidanceHash: null } }),
      prototype('pr-01m9k00000000000ac', { designSystem: { id: portal, guidanceHash: 'neu' } }),
      prototype('pr-01m9k00000000000ad', { designSystem: { id: marketing, guidanceHash: null } })
    ]
    const snapshot = {
      default: portal,
      systems: [system(portal, { guidanceHash: 'neu' })],
      tokensWaiting: ['pr-01m9k00000000000ab', 'pr-01m9k00000000000ad']
    }
    expect(designSystemRows(snapshot, entries, [])[0]).toMatchObject({ linked: 2, changed: 1, tokensWaiting: 1 })
    expect(designSystemRows({ ...snapshot, tokensWaiting: [] }, entries, [])[0]).toMatchObject({ tokensWaiting: 0 })
  })

  it('ohne Session „ohne Session“, ohne Datei nicht zu öffnen; ein unlesbarer Name zeigt die ID des Ordners', () => {
    const [row] = designSystemRows({ default: null, systems: [system(portal)] }, [], [])
    expect(row).toMatchObject({
      name: portal,
      isDefault: false,
      recordId: undefined,
      session: 'ohne Session',
      hasSession: false,
      statusWord: undefined,
      linked: 0,
      changed: 0
    })
  })

  it('nennt den Grund für „Tokens ungültig“ als Text, dazu Worktree und verknüpfte Datei', () => {
    const [row] = designSystemRows(
      {
        default: null,
        systems: [
          system(portal, { name: 'A', invalid: 'missing-colors', worktree: 'wt-farben', linkedFile: 'DESIGN.md' })
        ]
      },
      [],
      []
    )
    expect(row).toMatchObject({
      invalid: 'DESIGN.md nennt keine Farben',
      worktree: 'wt-farben',
      linkedFile: 'DESIGN.md'
    })
  })

  it('ordnet den Standard zuerst, dann nach Namen (D31)', () => {
    const rows = designSystemRows(
      {
        default: marketing,
        systems: [
          system('ds-01m9ka00000000000c', { name: 'Admin' }),
          system(portal, { name: 'Kundenportal' }),
          system(marketing, { name: 'Marketing' })
        ]
      },
      [],
      []
    )
    expect(rows.map(({ name }) => name)).toEqual(['Marketing', 'Admin', 'Kundenportal'])
  })
})

const row = (name: string, fields: Partial<DesignSystemRow> = {}): DesignSystemRow => ({
  id: `ds-${name}`,
  name,
  isDefault: false,
  session: 'ohne Session',
  hasSession: false,
  linked: 0,
  changed: 0,
  tokensWaiting: 0,
  ...fields
})

describe('„DESIGN.md fehlt“ und „Neuere Fassung“ sind kein Fehler (D20)', () => {
  it('zeigt sie als ruhiges Wort, nicht als „Tokens ungültig“, und nicht als auffällig', () => {
    const rows = designSystemRows(
      {
        default: null,
        systems: [
          system(portal, { name: 'A', invalid: 'missing-design' }),
          system(marketing, { name: 'B', invalid: 'newer-version' })
        ]
      },
      [],
      []
    )
    expect(rows.map(({ calm, invalid }) => ({ calm, invalid }))).toEqual([
      { calm: 'DESIGN.md fehlt', invalid: undefined },
      { calm: 'Neuere Fassung', invalid: undefined }
    ])
    const many = [...rows, ...['C', 'D', 'E', 'F', 'G'].map((name) => row(name))]
    expect(visibleDesignSystems(many, { open: undefined, showAll: false }).rows).toEqual([])
  })

  it('jeder andere Grund bleibt „Tokens ungültig“ mit Text', () => {
    expect(designSystemNotice('missing-colors')).toEqual({ invalid: 'DESIGN.md nennt keine Farben' })
    expect(designSystemNotice('missing-design')).toEqual({ calm: 'DESIGN.md fehlt' })
    expect(designSystemNotice(undefined)).toEqual({})
  })
})

describe('Sichtbare Designsysteme ab sieben (design-systems/05, D31)', () => {
  const many = [
    row('A', { isDefault: true }),
    row('B'),
    row('C', { recordId: 'pr-c' }),
    row('D', { changed: 1 }),
    row('E', { invalid: 'kaputt' }),
    row('F', { worktree: 'wt' }),
    row('G', { status: 'needs-you' }),
    row('H'),
    row('I', { status: 'running' })
  ]

  it('zeigt unter sieben Einträgen alles', () => {
    const few = many.slice(0, 6)
    expect(visibleDesignSystems(few, { open: undefined, showAll: false })).toEqual({ rows: few, hidden: 0 })
  })

  it('zeigt ab sieben nur Standard, offenes und auffälliges, in der Reihenfolge, und zählt den Rest', () => {
    const { rows, hidden } = visibleDesignSystems(many, { open: 'pr-c', showAll: false })
    expect(rows.map(({ name }) => name)).toEqual(['A', 'C', 'D', 'E', 'F', 'G'])
    expect(hidden).toBe(3)
  })

  it('ohne offenes fehlt auch C; „Alle anzeigen“ zeigt alles', () => {
    expect(visibleDesignSystems(many, { open: undefined, showAll: false }).hidden).toBe(4)
    expect(visibleDesignSystems(many, { open: undefined, showAll: true })).toEqual({ rows: many, hidden: 0 })
  })

  it('genau sieben gelten schon als viele', () => {
    expect(visibleDesignSystems(many.slice(0, 7), { open: undefined, showAll: false }).hidden).toBe(2)
  })
})
