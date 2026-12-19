import { describe, expect, it } from 'vitest'
import {
  agreedOf,
  compareExchange,
  decideExport,
  importChanges,
  normalize,
  openDecisions,
  type CompareInput
} from '@src/shared/work-contexts/exchange-compare'
import { readExchange, sectionExchangeId, writeExchange } from '@src/shared/work-contexts/exchange-format'

const context = '6f0c2a4e-1d3b-4c5a-8e9f-0a1b2c3d4e5f'
const entry = (n: number) => `0d6e2a4e-1d3b-4c5a-8e9f-0a1b2c3d4e5${n}`
type Sections = { section: string; entries: { id: string; text: string }[] }[]

const read = (text: string) => {
  const parsed = readExchange(text)
  if ('problem' in parsed) throw new Error(parsed.problem)
  return parsed
}
/** Die Datei, wie Minimap sie schreiben würde, mit eigener Überschrift je Abschnitt. */
const fileOf = (title: string, sections: Sections, contextId = context) =>
  read(
    writeExchange({
      contextId,
      revision: 3,
      title,
      sections: sections.map((section) => ({
        id: sectionExchangeId(contextId, section.section),
        heading: `Überschrift ${section.section}`,
        entries: section.entries
      })),
      derived: []
    })
  )

const baseSections: Sections = [
  {
    section: 'requirements',
    entries: [
      { id: entry(1), text: 'Export sicher' },
      { id: entry(2), text: 'Vorschau zeigen' }
    ]
  },
  { section: 'decisions', entries: [{ id: entry(3), text: 'Markdown als Austausch' }] }
]
const base = normalize(context, 'Stand', baseSections)

function input(local: Sections, file: Sections, more: Partial<CompareInput> = {}): CompareInput {
  return {
    contextId: context,
    local: normalize(context, more.local?.title ?? 'Stand', local),
    admitted: ['requirements', 'decisions'],
    withheld: { sections: ['notes'], entries: new Set([entry(9)]) },
    agreed: agreedOf(base),
    baseTexts: new Map([...base.entries].map(([id, item]) => [id, item.text])),
    file: fileOf('Stand', file),
    ...more
  }
}
const items = (result: ReturnType<typeof compareExchange>) => {
  if ('manual' in result) throw new Error(result.manual)
  return result.items
}

describe('Abgleich der Austauschfassung (Ticket 68)', () => {
  it('erkennt den eigenen Export als unverändert', () => {
    expect(items(compareExchange(input(baseSections, baseSections)))).toEqual([])
  })

  it('ordnet umbenannte Überschriften und verschobene Einträge über die Kennung zu', () => {
    const moved: Sections = [
      {
        section: 'decisions',
        entries: [
          { id: entry(2), text: 'Vorschau zeigen' },
          { id: entry(3), text: 'Markdown als Austausch' }
        ]
      },
      { section: 'requirements', entries: [{ id: entry(1), text: 'Export sicher' }] }
    ]
    expect(items(compareExchange(input(baseSections, moved)))).toEqual([])
  })

  it('übernimmt Änderungen nur aus der Datei ohne Konflikt und lässt lokale Änderungen stehen', () => {
    const local: Sections = [
      {
        section: 'requirements',
        entries: [
          { id: entry(1), text: 'Export sicher machen' },
          { id: entry(2), text: 'Vorschau zeigen' }
        ]
      },
      { section: 'decisions', entries: [{ id: entry(3), text: 'Markdown als Austausch' }] }
    ]
    const file: Sections = [
      {
        section: 'requirements',
        entries: [
          { id: entry(1), text: 'Export sicher' },
          { id: entry(4), text: 'Neu von außen' }
        ]
      },
      { section: 'decisions', entries: [{ id: entry(3), text: 'Markdown bleibt Austausch' }] }
    ]
    const found = items(compareExchange(input(local, file)))
    expect(found.map(({ key, change }) => [key, change])).toEqual([
      [entry(2), 'removed'],
      [entry(3), 'changed'],
      [entry(4), 'added']
    ])
    expect(openDecisions(found, [], 'import')).toBe(0)
    let n = 0
    const plan = importChanges(found, [], 5, () => `neu-${++n}`)
    expect(plan?.changes).toEqual([
      { kind: 'remove', id: entry(2), base: 5 },
      { kind: 'edit', id: entry(3), text: 'Markdown bleibt Austausch', base: 5 },
      { kind: 'add', entry: { id: 'neu-1', section: 'requirements', text: 'Neu von außen' } }
    ])
  })

  it('zeigt zwei Konflikte zugleich und sperrt den Import bis zur vollständigen Entscheidung', () => {
    const local: Sections = [
      {
        section: 'requirements',
        entries: [
          { id: entry(1), text: 'Lokal 1' },
          { id: entry(2), text: 'Lokal 2' }
        ]
      }
    ]
    const file: Sections = [
      {
        section: 'requirements',
        entries: [
          { id: entry(1), text: 'Datei 1' },
          { id: entry(2), text: 'Datei 2' }
        ]
      },
      { section: 'decisions', entries: [{ id: entry(3), text: 'Markdown als Austausch' }] }
    ]
    const found = items(compareExchange(input(local, file)))
    const conflicts = found.filter((item) => item.change === 'conflict')
    expect(conflicts).toHaveLength(2)
    expect(conflicts[0]).toMatchObject({ base: 'Export sicher', local: 'Lokal 1', file: 'Datei 1' })
    expect(importChanges(found, [], 5, () => 'x')).toBeUndefined()
    const half = [{ key: entry(1), choice: 'file' as const }]
    expect(openDecisions(found, half, 'import')).toBe(1)
    // Eine leere Kombination gilt nicht als Entscheidung.
    expect(openDecisions(found, [...half, { key: entry(2), choice: 'combined', text: '  ' }], 'import')).toBe(1)
    const all = [...half, { key: entry(2), choice: 'combined' as const, text: 'Lokal 2\nDatei 2' }]
    expect(importChanges(found, all, 5, () => 'x')?.changes).toEqual([
      { kind: 'edit', id: entry(1), text: 'Datei 1', base: 5 },
      { kind: 'edit', id: entry(2), text: 'Lokal 2\nDatei 2', base: 5 }
    ])
    // Lokal gewählt: nichts ändert sich am Bestand.
    const local2 = [
      { key: entry(1), choice: 'local' as const },
      { key: entry(2), choice: 'local' as const }
    ]
    expect(importChanges(found, local2, 5, () => 'x')?.changes).toEqual([])
  })

  it('verlangt ohne Basis für jeden Unterschied eine Entscheidung und folgert keine Löschung', () => {
    const file: Sections = [
      {
        section: 'requirements',
        entries: [
          { id: entry(1), text: 'Anders' },
          { id: entry(5), text: 'Nur in der Datei' }
        ]
      }
    ]
    const found = items(compareExchange(input(baseSections, file, { agreed: undefined })))
    expect(found.map(({ key, change, base }) => [key, change, base])).toEqual([
      [entry(1), 'conflict', undefined],
      [entry(5), 'conflict', undefined]
    ])
  })

  it('verlangt beim Export für jede Änderung der Datei eine Entscheidung und schreibt nur die Datei', () => {
    const file: Sections = [
      {
        section: 'requirements',
        entries: [
          { id: entry(1), text: 'Export sicher' },
          { id: entry(2), text: 'Vorschau außen' }
        ]
      },
      { section: 'decisions', entries: [{ id: entry(3), text: 'Markdown als Austausch' }] }
    ]
    const found = items(compareExchange(input(baseSections, file)))
    expect(openDecisions(found, [], 'export')).toBe(1)
    const doc = {
      contextId: context,
      revision: 2,
      title: 'Stand',
      sections: baseSections.map((section) => ({
        id: sectionExchangeId(context, section.section),
        heading: section.section,
        entries: section.entries
      })),
      derived: []
    }
    const parsed = fileOf('Stand', file)
    expect(decideExport(doc, found, [], parsed)).toBeUndefined()
    const decided = decideExport(doc, found, [{ key: entry(2), choice: 'file' }], parsed)
    expect(decided?.sections[0]?.entries[1]).toEqual({ id: entry(2), text: 'Vorschau außen' })
    expect(decideExport(doc, found, [{ key: entry(2), choice: 'local' }], parsed)).toEqual(doc)
  })

  it('behält beim Export die gewählte Dateifassung eines nicht gewählten Abschnitts in der Datei', () => {
    const file: Sections = [
      baseSections[0] as Sections[number],
      { section: 'decisions', entries: [{ id: entry(3), text: 'Markdown von Kollegin' }] }
    ]
    const parsed = fileOf('Stand', file)
    const found = items(compareExchange(input(baseSections, file)))
    const requirements = baseSections[0] as Sections[number]
    // Nur `requirements` ist gewählt; `decisions` bleibt in der Datei, wenn ihre Fassung gewählt ist.
    const doc = {
      contextId: context,
      revision: 2,
      title: 'Stand',
      sections: [
        {
          id: sectionExchangeId(context, 'requirements'),
          heading: 'requirements',
          entries: requirements.entries
        }
      ],
      derived: []
    }
    const kept = decideExport(doc, found, [{ key: entry(3), choice: 'file' }], parsed)
    expect(kept?.sections[1]).toEqual({
      id: sectionExchangeId(context, 'decisions'),
      heading: 'Überschrift decisions',
      entries: [{ id: entry(3), text: 'Markdown von Kollegin' }]
    })
    const combined = decideExport(doc, found, [{ key: entry(3), choice: 'combined', text: 'beides' }], parsed)
    expect(combined?.sections[1]?.entries).toEqual([{ id: entry(3), text: 'beides' }])
    // Die lokale Fassung eines nicht gewählten Abschnitts geht nicht hinaus: Er verlässt die Datei.
    expect(decideExport(doc, found, [{ key: entry(3), choice: 'local' }], parsed)).toEqual(doc)
  })

  it('übergeht Einträge zurückgehaltener Abschnitte ohne Inhalt', () => {
    const file: Sections = [
      ...baseSections,
      {
        section: 'notes',
        entries: [
          { id: entry(9), text: 'außen geändert' },
          { id: entry(8), text: 'neu privat' }
        ]
      }
    ]
    const result = compareExchange(input(baseSections, file))
    expect(result).toMatchObject({ items: [], ignored: 2 })
    expect(JSON.stringify(result)).not.toMatch(/außen geändert|neu privat/)
  })

  it('verlangt eine manuelle Prüfung bei fremdem Stand, doppelten, fehlenden oder unbekannten Kennungen', () => {
    const manual = (more: Partial<CompareInput>) => compareExchange({ ...input(baseSections, baseSections), ...more })
    expect(manual({ file: fileOf('Stand', baseSections, '7f0c2a4e-1d3b-4c5a-8e9f-0a1b2c3d4e5f') })).toEqual({
      manual: 'other-context'
    })
    const text = writeExchange({
      contextId: context,
      revision: 1,
      title: 'Stand',
      sections: [
        { id: sectionExchangeId(context, 'requirements'), heading: 'A', entries: [{ id: entry(1), text: 'x' }] }
      ],
      derived: []
    })
    const twice = text + `\n<!-- minimap:entry=${entry(1)} -->\n- noch einmal\n`
    expect(manual({ file: read(twice) })).toEqual({ manual: 'duplicate' })
    expect(manual({ file: read(text + '- ohne Kennung\n') })).toEqual({ manual: 'unmarked' })
    expect(manual({ file: read(text.replace('# Stand', '# Stand\n\nFreier Text')) })).toEqual({ manual: 'unmarked' })
    const unknownSection = text.replace(sectionExchangeId(context, 'requirements'), 'ffffffffffffffff')
    expect(manual({ file: read(unknownSection) })).toEqual({ manual: 'unknown' })
    expect(manual({ file: read(text.replace(entry(1), 'kein-uuid')) })).toEqual({ manual: 'unknown' })
  })
})
