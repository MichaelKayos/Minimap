import { describe, expect, it } from 'vitest'
import { designSystemPrototype } from '@src/shared/studio/design-system-link'
import {
  designSystemPreviewPath,
  hasConflictMarkers,
  patchPrototypeText,
  prototypeText,
  readPrototypeText,
  type Prototype
} from '@src/shared/studio/prototype-file'

// Über Vite eingelesen, weil shared keine Node-Module importiert.
const fixtures = import.meta.glob<string>('../../../../fixtures/design-studio/**/*.json', {
  query: '?raw',
  import: 'default',
  eager: true
})
const fixture = (name: string): string => {
  const text = fixtures[`../../../../fixtures/design-studio/${name}`]
  if (text === undefined) throw new Error(`Beispieldatei fehlt: ${name}`)
  return text
}
const cases = JSON.parse(fixture('cases.json')) as { results: Record<string, { kind?: string; reason?: string }> }

const own: Prototype = {
  id: 'pr-01m9fh5nt0garhjtdh',
  name: 'Kundenliste',
  createdAt: '2026-12-10T08:30:00Z',
  source: { kind: 'file', path: '.scratch/kunden/prototype/kundenliste/clickdummy.html' }
}

describe('Prototyp-Dateien lesen (Spike 07, cases.json)', () => {
  const prototypeCases = Object.entries(cases.results).filter(([name]) => name.endsWith('.json'))

  it('kennt Fälle für gültige, neuere und kaputte Prototypen', () => {
    expect(prototypeCases.map(([name]) => name)).toEqual(
      expect.arrayContaining([
        'studio/prototypes/pr-01m9fh5nt0garhjtdh.json',
        'newer/pr-01m9j9h0k1m2n3p4.json',
        'v2/pr-01m9kf00000000000a.json',
        'v2/pr-01m9kf00000000000b.json',
        'broken/pr-01m9ja00000000000c.json',
        'broken/pr-01m9ja00000000000d.json'
      ])
    )
  })

  it.each(prototypeCases)('%s liest sich wie erwartet', (name, expected) => {
    const read = readPrototypeText(fixture(name))
    if (expected.reason) expect(read).toEqual({ reason: expected.reason })
    else expect('kind' in read && read.kind).toBe(expected.kind)
  })

  it('liest Name, Quelle und Zeit einer Datei der Fassung 1', () => {
    expect(readPrototypeText(fixture('studio/prototypes/pr-01m9fh5nt0garhjtdh.json'))).toEqual({
      kind: 'ok',
      prototype: own
    })
    expect(readPrototypeText(fixture('studio/prototypes/pr-01m9fht620fjwa6c2v.json'))).toMatchObject({
      kind: 'ok',
      prototype: { source: { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } }
    })
  })

  it('zeigt von einer neueren Fassung nur, was sich lesen lässt', () => {
    expect(readPrototypeText(fixture('newer/pr-01m9j9h0k1m2n3p4.json'))).toEqual({
      kind: 'newer',
      preview: {
        schemaVersion: 3,
        id: 'pr-01m9j9h0k1m2n3p4',
        name: 'Kundenportal (Storybook)',
        createdAt: '2026-12-11T11:05:00Z'
      }
    })
  })

  it('liest Art und Verknüpfung der Fassung 2 (D9, D17)', () => {
    expect(readPrototypeText(fixture('v2/pr-01m9kf00000000000a.json'))).toEqual({
      kind: 'ok',
      prototype: {
        id: 'pr-01m9kf00000000000a',
        name: 'Kundenliste mit Designsystem',
        createdAt: '2026-12-18T09:00:00Z',
        source: { kind: 'file', path: '.scratch/kunden/prototype/kundenliste/clickdummy.html' },
        designSystem: {
          id: 'ds-01m9ka00000000000a',
          guidanceHash: '9f2c4e1a7b3d5f60819a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f70'
        }
      }
    })
    expect(readPrototypeText(fixture('v2/pr-01m9kf00000000000b.json'))).toEqual({
      kind: 'ok',
      prototype: {
        id: 'pr-01m9kf00000000000b',
        name: 'Kundenportal',
        createdAt: '2026-12-18T09:05:00Z',
        source: { kind: 'file', path: designSystemPreviewPath('ds-01m9ka00000000000a') },
        prototypeKind: 'design-system',
        designSystem: { id: 'ds-01m9ka00000000000a', guidanceHash: null }
      }
    })
  })

  it('Fassung 1 bleibt ohne Designsystem, auch mit gleichnamigen fremden Schlüsseln', () => {
    const text = JSON.stringify({
      ...JSON.parse(fixture('studio/prototypes/pr-01m9fh5nt0garhjtdh.json')),
      kind: 'design-system',
      design_system: { id: 'ds-01m9ka00000000000a', guidance_hash: null }
    })
    expect(readPrototypeText(text)).toEqual({ kind: 'ok', prototype: own })
  })

  it('Fassung 2 ohne kind ist ein Prototyp; design_system darf fehlen oder null sein', () => {
    const base = { schema_version: 2, id: own.id, name: own.name, created_at: own.createdAt, source: own.source }
    expect(readPrototypeText(JSON.stringify(base))).toEqual({ kind: 'ok', prototype: own })
    expect(readPrototypeText(JSON.stringify({ ...base, design_system: null }))).toEqual({ kind: 'ok', prototype: own })
  })

  it('weist ein Designsystem ab, das nicht auf sich und seine Musterseite zeigt, und kaputte Verknüpfungen', () => {
    const base = { schema_version: 2, id: own.id, name: 'x', created_at: own.createdAt }
    const read = (fields: object) => readPrototypeText(JSON.stringify({ ...base, ...fields }))
    const ds = 'ds-01m9ka00000000000a'
    const preview = { kind: 'file', path: designSystemPreviewPath(ds) }
    expect(read({ kind: 'design-system', source: preview })).toEqual({ reason: 'invalid-fields' })
    expect(read({ kind: 'design-system', source: null, design_system: { id: ds, guidance_hash: null } })).toEqual({
      reason: 'invalid-fields'
    })
    expect(
      read({
        kind: 'design-system',
        source: preview,
        design_system: { id: 'ds-01m9ka00000000000b', guidance_hash: null }
      })
    ).toEqual({ reason: 'invalid-fields' })
    expect(read({ kind: 'storybook', source: null })).toEqual({ reason: 'invalid-fields' })
    expect(read({ source: null, design_system: { id: 'pr-01m9ka00000000000a', guidance_hash: null } })).toEqual({
      reason: 'invalid-fields'
    })
    expect(read({ source: null, design_system: { id: ds, guidance_hash: '' } })).toEqual({ reason: 'invalid-fields' })
    expect(read({ source: null, design_system: { id: ds } })).toEqual({ reason: 'invalid-fields' })
  })

  it('nimmt ohne schema_version die Fassung 1 an', () => {
    const text = JSON.stringify({ id: own.id, name: 'Von Hand', created_at: own.createdAt, source: null })
    expect(readPrototypeText(text)).toMatchObject({ kind: 'ok', prototype: { name: 'Von Hand', source: null } })
  })

  it('weist kaputte Dateien und unerlaubte Quellen ab', () => {
    const base = { schema_version: 1, id: own.id, name: 'x', created_at: own.createdAt }
    const read = (fields: object) => readPrototypeText(JSON.stringify({ ...base, ...fields }))
    expect(readPrototypeText('{ kein JSON')).toEqual({ reason: 'invalid-format' })
    expect(readPrototypeText('[]')).toEqual({ reason: 'invalid-format' })
    expect(read({ source: { kind: 'file', path: '../draußen.html' } })).toEqual({ reason: 'invalid-fields' })
    expect(read({ source: { kind: 'file', path: 'C:/Users/x/a.html' } })).toEqual({ reason: 'invalid-fields' })
    expect(read({ source: { kind: 'file', path: '/etc/a.html' } })).toEqual({ reason: 'invalid-fields' })
    expect(read({ source: { kind: 'url', origin: 'http://localhost:5173', route: '/a?b=1' } })).toEqual({
      reason: 'invalid-fields'
    })
    expect(read({ source: { kind: 'url', origin: 'http://localhost.evil.com', route: '/' } })).toEqual({
      reason: 'invalid-fields'
    })
    expect(read({ id: 'pr-1' })).toEqual({ reason: 'invalid-fields' })
    expect(read({ name: '  ' })).toEqual({ reason: 'invalid-fields' })
  })

  it('hält nur das Markenpaar für einen Konflikt, nicht eine Zeile =======', () => {
    expect(hasConflictMarkers('Titel\n=======\n')).toBe(false)
    expect(hasConflictMarkers('<<<<<<< HEAD\na\n=======\nb\n>>>>>>> zweig\n')).toBe(true)
  })
})

describe('Prototyp-Dateien schreiben', () => {
  it('schreibt Snake-Case in fester Reihenfolge und liest es zurück', () => {
    const text = prototypeText(own)!
    expect(Object.keys(JSON.parse(text) as object)).toEqual(['schema_version', 'id', 'name', 'created_at', 'source'])
    expect(readPrototypeText(text)).toEqual({ kind: 'ok', prototype: own })
  })

  it('schreibt keinen ungültigen Prototyp', () => {
    expect(prototypeText({ ...own, id: 'pr-kaputt' })).toBeUndefined()
    expect(prototypeText({ ...own, source: { kind: 'url', origin: 'http://example.com', route: '/' } })).toBeUndefined()
  })

  it('behält beim Ändern fremde Schlüssel (S2)', () => {
    const text = JSON.stringify({ ...JSON.parse(prototypeText(own)!), reviewer_hint: 'von Hand' }, null, 2)
    const patched = patchPrototypeText(text, { name: 'Kundenliste neu' })
    expect('text' in patched && JSON.parse(patched.text)).toMatchObject({
      name: 'Kundenliste neu',
      reviewer_hint: 'von Hand'
    })
  })

  it('schreibt Fassung 1, solange kein Feld der Fassung 2 gesetzt ist; sonst Fassung 2 mit kind und design_system', () => {
    expect(JSON.parse(prototypeText(own)!)).toMatchObject({ schema_version: 1 })
    expect(prototypeText(own)).not.toContain('design_system')
    const linked = { ...own, designSystem: { id: 'ds-01m9ka00000000000a', guidanceHash: null } }
    const text = prototypeText(linked)!
    expect(Object.keys(JSON.parse(text) as object)).toEqual([
      'schema_version',
      'id',
      'name',
      'created_at',
      'kind',
      'source',
      'design_system'
    ])
    expect(JSON.parse(text)).toMatchObject({
      schema_version: 2,
      kind: 'prototype',
      design_system: { id: 'ds-01m9ka00000000000a', guidance_hash: null }
    })
    expect(readPrototypeText(text)).toEqual({ kind: 'ok', prototype: linked })
  })

  it('schreibt die Datei eines Designsystems mit Musterseite und Verweis auf sich (D9)', () => {
    const record = designSystemPrototype(
      { id: 'pr-01m9kf00000000000b', name: 'Kundenportal', createdAt: '2026-12-18T09:05:00Z' },
      'ds-01m9ka00000000000a'
    )
    expect(JSON.parse(prototypeText(record)!)).toEqual(JSON.parse(fixture('v2/pr-01m9kf00000000000b.json')))
    expect(prototypeText({ ...record, source: null })).toBeUndefined()
  })

  it('hebt eine Datei der Fassung 1 erst mit einer Verknüpfung auf Fassung 2, fremde Schlüssel bleiben', () => {
    const v1 = JSON.stringify({ ...JSON.parse(prototypeText(own)!), reviewer_hint: 'von Hand' }, null, 2)
    const renamed = patchPrototypeText(v1, { name: 'Neu' })
    expect('text' in renamed && JSON.parse(renamed.text)).toMatchObject({ schema_version: 1, name: 'Neu' })
    const link = { id: 'ds-01m9ka00000000000a', guidanceHash: null }
    const linked = patchPrototypeText(v1, { designSystem: link })
    expect('text' in linked && JSON.parse(linked.text)).toMatchObject({
      schema_version: 2,
      reviewer_hint: 'von Hand',
      design_system: { id: 'ds-01m9ka00000000000a', guidance_hash: null }
    })
    expect('text' in linked && readPrototypeText(linked.text)).toMatchObject({
      kind: 'ok',
      prototype: { designSystem: link }
    })
    // Lösen in Fassung 1 ändert nichts; in Fassung 2 fällt die Verknüpfung weg, die Fassung bleibt.
    expect(patchPrototypeText(v1, { designSystem: null })).toEqual({ text: `${v1}\n` })
    const unlinked = 'text' in linked ? patchPrototypeText(linked.text, { designSystem: null }) : undefined
    expect(unlinked && 'text' in unlinked && JSON.parse(unlinked.text)).toEqual(
      expect.not.objectContaining({ design_system: expect.anything() })
    )
    expect(unlinked && 'text' in unlinked && JSON.parse(unlinked.text)).toMatchObject({ schema_version: 2 })
  })

  it('schreibt keine Verknüpfung, die sich nicht gültig liest', () => {
    expect(patchPrototypeText(prototypeText(own)!, { designSystem: { id: 'ds-kaputt', guidanceHash: null } })).toEqual({
      reason: 'invalid-fields'
    })
    const record = prototypeText(
      designSystemPrototype(
        { id: 'pr-01m9kf00000000000b', name: 'Kundenportal', createdAt: '2026-12-18T09:05:00Z' },
        'ds-01m9ka00000000000a'
      )
    )!
    // Ein Designsystem zeigt immer auf sich: Ein anderes ergibt keine gültige Datei.
    expect(patchPrototypeText(record, { designSystem: { id: 'ds-01m9ka00000000000b', guidanceHash: null } })).toEqual({
      reason: 'invalid-fields'
    })
  })

  it('ändert keine neuere Fassung und keine kaputte Datei', () => {
    expect(patchPrototypeText(fixture('newer/pr-01m9j9h0k1m2n3p4.json'), { name: 'x' })).toEqual({
      reason: 'newer-version'
    })
    expect(patchPrototypeText(fixture('broken/pr-01m9ja00000000000c.json'), { name: 'x' })).toEqual({
      reason: 'conflicted'
    })
    expect(patchPrototypeText(prototypeText(own)!, { name: '' })).toEqual({ reason: 'invalid-fields' })
  })
})

describe('Herkunft aus einer Interaktion (agent-driven-interactions/20)', () => {
  const copied: Prototype = {
    ...own,
    source: { kind: 'file', path: '.minimap/studio/imports/pr-01m9fh5nt0garhjtdh/index.html' },
    origin: { interactionId: 'i-frage', version: 3, copiedAt: '2026-12-20T09:00:00.000Z' }
  }

  it('schreibt und liest Frage, Fassung und Zeitpunkt der Kopie', () => {
    const text = prototypeText(copied)!
    expect(JSON.parse(text)).toMatchObject({
      origin: { interaction_id: 'i-frage', version: 3, copied_at: '2026-12-20T09:00:00.000Z' }
    })
    expect(readPrototypeText(text)).toEqual({ kind: 'ok', prototype: copied })
  })

  it('lässt eine unpassende Herkunft weg und liest den Prototyp trotzdem', () => {
    const text = JSON.stringify({ ...JSON.parse(prototypeText(own)!), origin: { interaction_id: 'x', version: 0 } })
    expect(readPrototypeText(text)).toEqual({ kind: 'ok', prototype: own })
  })

  it('behält die Herkunft beim Umbenennen', () => {
    const patched = patchPrototypeText(prototypeText(copied)!, { name: 'Neu' })
    expect('text' in patched && readPrototypeText(patched.text)).toEqual({
      kind: 'ok',
      prototype: { ...copied, name: 'Neu' }
    })
  })
})
