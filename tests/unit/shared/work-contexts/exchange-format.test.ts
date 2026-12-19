import { describe, expect, it } from 'vitest'
import {
  readExchange,
  sectionExchangeId,
  writeExchange,
  type ExchangeDocument
} from '@src/shared/work-contexts/exchange-format'

const context = '6f0c2a4e-1d3b-4c5a-8e9f-0a1b2c3d4e5f'
const entry = (n: number) => `0d6e2a4e-1d3b-4c5a-8e9f-0a1b2c3d4e5${n}`

const doc: ExchangeDocument = {
  contextId: context,
  revision: 7,
  title: 'Export\nsicher',
  sections: [
    {
      id: sectionExchangeId(context, 'requirements'),
      heading: 'Anforderungen',
      entries: [
        { id: entry(1), text: 'Erste Zeile\nzweite Zeile\n\nnach Leerzeile' },
        { id: entry(2), text: '<!-- minimap:section=ffffffffffffffff -->\n# keine Überschrift\n- kein Eintrag' }
      ]
    },
    { id: sectionExchangeId(context, 'own-abc'), heading: 'Eigenes', entries: [{ id: entry(3), text: '' }] }
  ],
  derived: [{ id: entry(4), heading: 'Lokaler Überblick', text: '# Export · V7\n\n## Anforderungen\n- a' }]
}

describe('Austauschfassung Format 1 (Ticket 67)', () => {
  it('schreibt Kopfzeile, Titel und Marken und liest sie unverändert zurück', () => {
    const text = writeExchange(doc)
    expect(text.split('\n')[0]).toBe(`<!-- minimap:exchange format=1 context=${context} revision=7 -->`)
    expect(text).toContain('# Export sicher\n')
    const read = readExchange(text)
    if ('problem' in read) throw new Error(read.problem)
    expect(read).toMatchObject({ format: 1, contextId: context, revision: 7, title: 'Export sicher', duplicates: [] })
    expect(read.sections.map(({ id, heading, entries }) => ({ id, heading, entries }))).toEqual(doc.sections)
    expect(read.derived).toEqual(doc.derived)
  })

  it('liest Windows-Zeilenenden wie Zeilenumbrüche', () => {
    const read = readExchange(writeExchange(doc).replace(/\n/g, '\r\n'))
    if ('problem' in read) throw new Error(read.problem)
    expect(read.sections[0]?.entries[0]?.text).toBe('Erste Zeile\nzweite Zeile\n\nnach Leerzeile')
  })

  it('hält Marken und Überschriften im Text eines Eintrags für Inhalt', () => {
    const read = readExchange(writeExchange(doc))
    if ('problem' in read) throw new Error(read.problem)
    expect(read.sections).toHaveLength(2)
    expect(read.sections[0]?.entries[1]?.text).toContain('<!-- minimap:section=ffffffffffffffff -->')
  })

  it('ordnet nach Kennung zu: umbenannte Überschriften bleiben derselbe Abschnitt', () => {
    const renamed = writeExchange(doc).replace('## Anforderungen', '## Was gebraucht wird')
    const read = readExchange(renamed)
    if ('problem' in read) throw new Error(read.problem)
    expect(read.sections[0]).toMatchObject({
      id: sectionExchangeId(context, 'requirements'),
      heading: 'Was gebraucht wird'
    })
  })

  it('verwendet bedeutungsfreie Kennungen ohne Schlüssel, Namen oder Pfade', () => {
    const id = sectionExchangeId(context, 'requirements')
    expect(id).toMatch(/^[0-9a-f]{16}$/)
    expect(sectionExchangeId(context, 'requirements')).toBe(id)
    expect(sectionExchangeId('anderer-stand', 'requirements')).not.toBe(id)
    expect(writeExchange(doc)).not.toMatch(/requirements|own-abc/)
  })

  it('meldet doppelte Kennungen und lehnt fremde Dateien ab', () => {
    const twice = writeExchange(doc) + `\n<!-- minimap:entry=${entry(1)} -->\n- noch einmal\n`
    const read = readExchange(twice)
    if ('problem' in read) throw new Error(read.problem)
    expect(read.duplicates).toEqual([entry(1)])
    expect(readExchange('# Nur Markdown\n')).toEqual({ problem: 'no-header' })
    expect(readExchange(writeExchange(doc).replace('format=1', 'format=2'))).toEqual({ problem: 'format' })
  })

  it('bewahrt außerhalb ergänzten Text unter einer Überschrift als Zusatz', () => {
    const added = writeExchange(doc).replace('## Eigenes\n', '## Eigenes\n\nvon Hand ergänzt\n')
    const read = readExchange(added)
    if ('problem' in read) throw new Error(read.problem)
    expect(read.sections[1]?.extra).toBe('von Hand ergänzt')
  })
})
