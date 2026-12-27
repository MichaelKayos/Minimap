import { describe, expect, it } from 'vitest'
import type { DesignSystemEntry } from '@src/shared/studio/design-systems-model'
import type { StudioEntry } from '@src/shared/studio/model'
import {
  handoffDesignFile,
  linkedPrototypeRows,
  openDesignSystem,
  openPrototype,
  pendingCount,
  specimenMissing
} from '@src/renderer/src/studio/design-system-tab'
import { session } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'

const system = (id: string, fields: Partial<DesignSystemEntry> = {}): DesignSystemEntry => ({
  id,
  folder: `.minimap/studio/design-systems/${id}`,
  hasPreview: true,
  guidanceHash: 'h2',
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

const record = (id: string, designSystem: string) =>
  prototype(id, { prototypeKind: 'design-system', designSystem: { id: designSystem, guidanceHash: null } })

const linked = (id: string, name: string, hash: string | null, fields: Partial<Editable> = {}) =>
  prototype(id, { name, designSystem: { id: portal, guidanceHash: hash }, ...fields })

describe('Designsystem als Tab (design-systems/07)', () => {
  it('erkennt die Datei des Designsystems im aktiven Tab, nicht einen verknüpften Prototyp', () => {
    const entries = [record('pr-a', portal), linked('pr-b', 'Rechnungen', 'h2')]
    const systems = [system(portal)]
    expect(openDesignSystem('pr-a', entries, systems)?.system.id).toBe(portal)
    expect(openDesignSystem('pr-a', entries, systems)?.record.id).toBe('pr-a')
    expect(openDesignSystem('pr-b', entries, systems)).toBeUndefined()
    expect(openDesignSystem(undefined, entries, systems)).toBeUndefined()
  })

  it('nimmt nur die älteste Datei eines Designsystems und keines, das der Stand nicht kennt', () => {
    const entries = [record('pr-b', portal), record('pr-a', portal), record('pr-c', marketing)]
    expect(openDesignSystem('pr-b', entries, [system(portal)])).toBeUndefined()
    expect(openDesignSystem('pr-a', entries, [system(portal)])?.record.id).toBe('pr-a')
    expect(openDesignSystem('pr-c', entries, [system(portal)])).toBeUndefined()
  })

  it('sortiert „Prototypen“ nach Zustand, dann nach Namen, mit Session und Statuswort (D25)', () => {
    const entries = [
      record('pr-0', portal),
      linked('pr-a', 'Zahlungen', 'h2'),
      linked('pr-b', 'Dashboard', 'h2'),
      linked('pr-c', 'Rechnungen', 'h1', { session: sid('s-1') }),
      linked('pr-d', 'Angebote', null),
      prototype('pr-e', { name: 'Fremd', designSystem: { id: marketing, guidanceHash: 'x' } })
    ]
    const rows = linkedPrototypeRows(
      system(portal),
      entries,
      ['pr-a', 'pr-d'],
      [session({ id: 's-1', title: 'Rechnungen bauen', status: 'needs-you' })]
    )
    expect(rows.map(({ name, state }) => [name, state])).toEqual([
      ['Angebote', 'changed'],
      ['Rechnungen', 'changed'],
      ['Zahlungen', 'tokens-waiting'],
      ['Dashboard', 'current']
    ])
    expect(rows[1]).toMatchObject({ session: 'Rechnungen bauen', status: 'needs-you', hasSession: true })
    expect(rows[1]!.statusWord).toBeTruthy()
    expect(rows[0]).toMatchObject({ session: 'ohne Session', hasSession: false, statusWord: undefined })
  })

  it('zählt als „nicht übernommen“ nur „Designsystem geändert“', () => {
    expect(
      pendingCount([{ state: 'changed' }, { state: 'tokens-waiting' }, { state: 'current' }, { state: 'changed' }])
    ).toBe(2)
    expect(pendingCount([])).toBe(0)
  })

  it('zeigt „Musterseite fehlt“ ohne preview.html, mit Session nur, solange die Seite nicht lädt (D29, S12)', () => {
    expect(specimenMissing({ hasPreview: true }, false, false)).toBe(false)
    expect(specimenMissing({ hasPreview: false }, false, true)).toBe(true)
    expect(specimenMissing({ hasPreview: false }, true, true)).toBe(false)
    expect(specimenMissing({ hasPreview: false }, true, false)).toBe(true)
  })

  it('nennt im Auftrag die Designdatei des verknüpften Designsystems, nicht an der Musterseite (D12)', () => {
    const systems = [system(portal), system(marketing, { linkedFile: 'docs/DESIGN.md' })]
    const link = (id: string) => ({ id, guidanceHash: 'h1' })
    expect(handoffDesignFile(undefined, systems)).toBeUndefined()
    expect(handoffDesignFile(prototype('p1'), systems)).toBeUndefined()
    expect(handoffDesignFile(prototype('p1', { designSystem: link(marketing) }), systems)).toBe('docs/DESIGN.md')
    expect(handoffDesignFile(prototype('p1', { designSystem: link('ds-unbekannt') }), systems)).toBeUndefined()
    const specimen = prototype('p1', { designSystem: link(portal), prototypeKind: 'design-system' })
    expect(handoffDesignFile(specimen, systems)).toBeUndefined()
  })
})

describe('Prototyp als Tab (design-systems/09, D11, D17)', () => {
  const file = { kind: 'file', path: 'docs/a.html' } as const
  const systems = [system(portal)]

  it('nennt Designsystem und Bezug; ohne Hash am Prototyp „geändert“ (D28)', () => {
    const entries = [prototype('pr-a', { source: file, designSystem: { id: portal, guidanceHash: null } })]
    expect(openPrototype('pr-a', entries, systems)).toMatchObject({ system: { id: portal }, relation: 'changed' })
    const current = [prototype('pr-a', { source: file, designSystem: { id: portal, guidanceHash: 'h2' } })]
    expect(openPrototype('pr-a', current, systems)?.relation).toBe('current')
  })

  it('ohne Verknüpfung nur der Prototyp; die Dateien der Designsysteme nicht', () => {
    expect(openPrototype('pr-a', [prototype('pr-a', { source: file })], systems)).toEqual({
      record: expect.objectContaining({ id: 'pr-a' })
    })
    expect(openPrototype('pr-r', [record('pr-r', portal)], systems)).toBeUndefined()
  })

  it('auch eine Dev-URL oder ein Prototyp ohne Quelle zeigt „Kein Designsystem“ und lässt sich verknüpfen (D11)', () => {
    const url = { kind: 'url', origin: 'http://localhost:5173', route: '/' } as const
    expect(openPrototype('pr-a', [prototype('pr-a', { source: url })], systems)).toEqual({
      record: expect.objectContaining({ id: 'pr-a' })
    })
    const linked = [prototype('pr-a', { source: url, designSystem: { id: portal, guidanceHash: null } })]
    expect(openPrototype('pr-a', linked, systems)).toMatchObject({ system: { id: portal }, relation: 'changed' })
    expect(openPrototype('pr-b', [prototype('pr-b')], systems)).toEqual({
      record: expect.objectContaining({ id: 'pr-b' })
    })
  })
})
