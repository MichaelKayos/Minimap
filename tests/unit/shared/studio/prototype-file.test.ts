import { describe, expect, it } from 'vitest'
import {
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
        schemaVersion: 2,
        id: 'pr-01m9j9h0k1m2n3p4',
        name: 'Kundenportal (Storybook)',
        createdAt: '2026-12-11T11:05:00Z'
      }
    })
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
