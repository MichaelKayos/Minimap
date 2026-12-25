import { describe, expect, it, vi } from 'vitest'
import { Document } from 'yaml'
import {
  fieldValue,
  firstText,
  importPath,
  originFields,
  readImportEntries,
  readImportEntry
} from '@src/shared/workflow/import/source'

describe('Quelldateien lesen', () => {
  it('liest Name, Frontmatter als Text und den Text ohne Frontmatter', () => {
    const entry = readImportEntry({
      path: 'Backlog\\PBI-1 Ausweis.md',
      text: '\uFEFF---\r\ntype: PBI\r\npbl-id: 007\r\norder: 2\r\n---\r\n\r\nText\r\n\r\n'
    })
    expect(entry.path).toBe('Backlog/PBI-1 Ausweis.md')
    expect(entry.name).toBe('PBI-1 Ausweis')
    expect(entry.data).toEqual({ type: 'PBI', 'pbl-id': '007', order: '2' })
    expect(entry.body).toBe('Text')
  })

  it('ohne Frontmatter ist der ganze Text der Text', () => {
    expect(readImportEntry({ path: 'a.md', text: '# A\n\nText' })).toMatchObject({ data: {}, body: '# A\n\nText' })
  })

  it('ungültige Frontmatter gilt als leer', () => {
    for (const yaml of ['parent: [[A', 'a: 1\na: 2', 'a: &x 1\nb: *x', '- liste', 'nur text']) {
      expect(readImportEntry({ path: 'a.md', text: `---\n${yaml}\n---\nText` })).toMatchObject({
        data: {},
        body: 'Text'
      })
    }
  })

  it('verschachtelte Schlüssel gelten sofort als ungültig und halten den Import nicht auf', () => {
    const yaml = `x: ${'{'.repeat(20)}a${'}'.repeat(20)}`
    const toJS = vi.spyOn(Document.prototype, 'toJS')
    const entry = readImportEntry({ path: 'a.md', text: `---\n${yaml}\n---\nText` })
    const converted = toJS.mock.calls.length
    toJS.mockRestore()
    expect(entry).toMatchObject({ data: {}, invalid: true, body: 'Text' })
    // Die Zeit steckt im Umwandeln: 400 Ebenen brauchten Sekunden, 700 über 20. Geprüft ist, dass es ausbleibt.
    expect(converted).toBe(0)
  })

  it('leere Frontmatter ist gültig, ein unbekannter Tag auch; der Wert bleibt Text', () => {
    expect(readImportEntry({ path: 'a.md', text: '---\n\n---\nText' })).not.toHaveProperty('invalid')
    const entry = readImportEntry({ path: 'a.md', text: '---\na: !x 007\nb: true\nc: null\nd:\n---\n' })
    expect(entry).not.toHaveProperty('invalid')
    expect(entry.data).toStrictEqual({ a: '007', b: 'true', c: 'null', d: '' })
  })

  it('der erste Text eines Werts: auch aus Listen und `[[Name]]` ohne Anführungszeichen', () => {
    expect(firstText(' PBI ')).toBe('PBI')
    expect(firstText([['Vormerkungen']])).toBe('Vormerkungen')
    expect(firstText(['', 'b'])).toBe('b')
    expect(firstText({ a: 'b' })).toBe('')
    expect(firstText(null)).toBe('')
  })

  it('ein Feld fehlt: leer, auch bei Namen wie `__proto__`', () => {
    const entry = readImportEntry({ path: 'a.md', text: '---\ntype: PBI\n---\n' })
    expect(fieldValue(entry, 'status')).toBe('')
    expect(fieldValue(entry, '__proto__')).toBe('')
    expect(fieldValue(entry, 'toString')).toBe('')
  })

  it('die übrige Frontmatter als geordnete Liste aus Schlüssel und Text', () => {
    const entry = readImportEntry({
      path: 'a.md',
      text: [
        '---',
        'title: Titel',
        'moscow: Must',
        'assignee: "[[Erika Beispiel]]"',
        'reviewer: [[Max Muster]]',
        'tags:',
        '  - a',
        '  - b',
        'due: 2026-12-15',
        'leer:',
        'plan: { a: 1 }',
        'description: Text',
        '---'
      ].join('\n')
    })
    expect(originFields(entry, ['title', 'description'])).toEqual([
      { key: 'moscow', value: 'Must' },
      { key: 'assignee', value: '[[Erika Beispiel]]' },
      { key: 'reviewer', value: '[[Max Muster]]' },
      { key: 'tags', value: 'a, b' },
      { key: 'due', value: '2026-12-15' },
      { key: 'leer', value: '' },
      { key: 'plan', value: 'a: 1' }
    ])
  })

  it('Pfade mit `/`, ohne `./` am Anfang und in NFC; sortiert nach Pfad', () => {
    expect(importPath('./Ordner\\Ru\u0308ckgabe.md')).toBe('Ordner/R\u00fcckgabe.md')
    const sorted = readImportEntries([
      { path: 'b.md', text: '' },
      { path: 'a/c.md', text: '' }
    ])
    expect(sorted.map(({ path }) => path)).toEqual(['a/c.md', 'b.md'])
  })
})
