import { describe, expect, it } from 'vitest'
import {
  designFileOf,
  designSystemPrototype,
  designSystemRecordOf,
  designSystemRelation,
  isDesignSystemRecord,
  linkedPrototypes,
  referencedDesignSystem
} from '@src/shared/studio/design-system-link'
import { designSystemPreviewPath, type Prototype } from '@src/shared/studio/prototype-file'

const kunden = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const at = '2026-12-18T09:00:00Z'

const prototype = (id: string, designSystem?: Prototype['designSystem']): Prototype => ({
  id,
  name: id,
  createdAt: at,
  source: null,
  ...(designSystem && { designSystem })
})
const record = (id: string, designSystem: string): Prototype =>
  designSystemPrototype({ id, name: id, createdAt: at }, designSystem)

describe('Designsystem als Prototyp (design-systems/04, D9)', () => {
  it('die Datei eines Designsystems hat seine Musterseite als Quelle und zeigt auf sich, ohne Hash', () => {
    expect(record('pr-01m9kf00000000000b', kunden)).toEqual({
      id: 'pr-01m9kf00000000000b',
      name: 'pr-01m9kf00000000000b',
      createdAt: at,
      source: { kind: 'file', path: `.minimap/studio/design-systems/${kunden}/preview.html` },
      prototypeKind: 'design-system',
      designSystem: { id: kunden, guidanceHash: null }
    })
    expect(designSystemPreviewPath(kunden)).toBe(`.minimap/studio/design-systems/${kunden}/preview.html`)
  })

  it('erkennt die Datei eines Designsystems; ein verknüpfter Prototyp ist keine', () => {
    expect(isDesignSystemRecord(record('pr-01m9kf00000000000b', kunden))).toBe(true)
    expect(isDesignSystemRecord(prototype('pr-01m9kf00000000000a', { id: kunden, guidanceHash: null }))).toBe(false)
    expect(isDesignSystemRecord({})).toBe(false)
  })

  it('findet die Datei eines Designsystems; bei zweien gilt die älteste ID', () => {
    const all = [
      prototype('pr-01m9kf00000000000a', { id: kunden, guidanceHash: null }),
      record('pr-01m9kf00000000000d', kunden),
      record('pr-01m9kf00000000000c', kunden),
      record('pr-01m9kf00000000000e', marketing)
    ]
    expect(designSystemRecordOf(all, kunden)?.id).toBe('pr-01m9kf00000000000c')
    expect(designSystemRecordOf(all, marketing)?.id).toBe('pr-01m9kf00000000000e')
    expect(designSystemRecordOf(all, 'ds-01m9ka00000000000z')).toBeUndefined()
  })
})

describe('„Designsystem geändert“ (D17, D28)', () => {
  const hash = 'a'.repeat(64)

  it('eben verknüpft (ohne Hash) ist geändert, auch wenn das Designsystem einen hat', () => {
    expect(designSystemRelation({ id: kunden, guidanceHash: null }, { guidanceHash: hash })).toBe('changed')
    expect(designSystemRelation({ id: kunden, guidanceHash: null }, undefined)).toBe('changed')
  })

  it('gleicher Hash ist übernommen, ein anderer geändert', () => {
    expect(designSystemRelation({ id: kunden, guidanceHash: hash }, { guidanceHash: hash })).toBe('current')
    expect(designSystemRelation({ id: kunden, guidanceHash: hash }, { guidanceHash: 'b'.repeat(64) })).toBe('changed')
  })

  it('ohne aktuellen Hash des Designsystems (Tokens ungültig) bleibt ein gesetzter Hash übernommen', () => {
    expect(designSystemRelation({ id: kunden, guidanceHash: hash }, { guidanceHash: undefined })).toBe('current')
  })

  it('listet die verknüpften Prototypen mit ihrem Stand, ohne die Datei des Designsystems und ohne fremde', () => {
    const all = [
      prototype('pr-01m9kf00000000000a', { id: kunden, guidanceHash: hash }),
      prototype('pr-01m9kf00000000000b', { id: kunden, guidanceHash: null }),
      prototype('pr-01m9kf00000000000c', { id: kunden, guidanceHash: 'c'.repeat(64) }),
      prototype('pr-01m9kf00000000000d', { id: marketing, guidanceHash: hash }),
      prototype('pr-01m9kf00000000000e'),
      record('pr-01m9kf00000000000f', kunden)
    ]
    expect(
      linkedPrototypes(all, { id: kunden, guidanceHash: hash }).map(({ prototype, relation }) => [
        prototype.id,
        relation
      ])
    ).toEqual([
      ['pr-01m9kf00000000000a', 'current'],
      ['pr-01m9kf00000000000b', 'changed'],
      ['pr-01m9kf00000000000c', 'changed']
    ])
  })

  it('„Tokens warten“ steht neben der Beziehung, aus den IDs des Stands (design-systems/08, D23, D28)', () => {
    const all = [
      prototype('pr-01m9kf00000000000a', { id: kunden, guidanceHash: hash }),
      prototype('pr-01m9kf00000000000b', { id: kunden, guidanceHash: null }),
      record('pr-01m9kf00000000000f', kunden)
    ]
    const waiting = ['pr-01m9kf00000000000b', 'pr-01m9kf00000000000f']
    expect(
      linkedPrototypes(all, { id: kunden, guidanceHash: hash }, waiting).map(
        ({ prototype, relation, tokensWaiting }) => [prototype.id, relation, tokensWaiting]
      )
    ).toEqual([
      ['pr-01m9kf00000000000a', 'current', false],
      ['pr-01m9kf00000000000b', 'changed', true]
    ])
  })
})

describe('Auf welche DESIGN.md ein Auftrag zeigt (design-systems/09, D12, D13)', () => {
  it('die verknüpfte am Ort, sonst die eigene im Ordner', () => {
    const folder = `.minimap/studio/design-systems/${kunden}`
    expect(designFileOf({ folder })).toBe(`${folder}/DESIGN.md`)
    expect(designFileOf({ folder, linkedFile: 'docs/DESIGN.md' })).toBe('docs/DESIGN.md')
  })

  it('nur ein verknüpfter Prototyp verweist, die Datei eines Designsystems nie', () => {
    expect(referencedDesignSystem(undefined)).toBeUndefined()
    expect(referencedDesignSystem(prototype('p1'))).toBeUndefined()
    expect(referencedDesignSystem(prototype('p1', { id: marketing, guidanceHash: 'h1' }))).toBe(marketing)
    expect(referencedDesignSystem(record('pr-01m9kf00000000000b', kunden))).toBeUndefined()
  })
})
