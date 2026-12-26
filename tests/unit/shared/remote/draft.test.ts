/** Der Entwurf einer Idee aus Plan und Tickets (remote-control/21), auch aus unfertigen und ungültigen Dateien. */
import { describe, expect, it } from 'vitest'
import { isComplete, readDraft } from '@src/shared/remote/draft'

const spec = `# CSV-Export

## Ergebnis

Buchungen lassen sich als Datei holen.

## Entscheidungen

1. **Format:** CSV,
   mit Semikolon
2. Nur für Administratoren
Kein Punkt der Liste.

## Offene Fragen

- Wie heißt die Datei?
`

describe('readDraft', () => {
  it('liest Ergebnis, Entscheidungen, offene Fragen und Tickets', () => {
    const tickets = [
      { file: '01-export.md', text: '---\nstage: x\n---\n\n# 01: Export schreiben\n' },
      { file: '02-knopf.md', text: '' }
    ]
    expect(readDraft(spec, tickets)).toEqual({
      outcome: 'Buchungen lassen sich als Datei holen.',
      decisions: [{ topic: 'Format', answer: 'CSV, mit Semikolon' }, { answer: 'Nur für Administratoren' }],
      open: ['Wie heißt die Datei?'],
      tickets: ['Export schreiben', '02-knopf']
    })
  })

  it('liest die englische Fassung und Zeilenenden von Windows', () => {
    const english = '## Outcome\r\nA file.\r\n## Decisions\r\n1. **Format**: CSV\r\n## Open questions\r\nNone.\r\n'
    expect(readDraft(english, [])).toEqual({
      outcome: 'A file.',
      decisions: [{ topic: 'Format', answer: 'CSV' }],
      open: [],
      tickets: []
    })
  })

  it('ist ohne Plan oder mit fremdem Inhalt leer und begrenzt, was hinausgeht', () => {
    const empty = { decisions: [], open: [], tickets: [] }
    expect(readDraft(undefined, [])).toEqual(empty)
    expect(readDraft('kein Markdown {{{', [])).toEqual(empty)
    const long = readDraft(`## Ergebnis\n${'x'.repeat(9000)}\n## Offene Fragen\n${'- y\n'.repeat(500)}`, [])
    expect(long.outcome!.length).toBeLessThanOrEqual(2000)
    expect(long.open).toHaveLength(100)
  })
})

it('ist vollständig, sobald nichts mehr offen ist und Tickets da sind', () => {
  const draft = { decisions: [], open: [], tickets: ['Export'] }
  expect(isComplete(draft)).toBe(true)
  expect(isComplete({ ...draft, open: ['Wie?'] })).toBe(false)
  expect(isComplete({ ...draft, tickets: [] })).toBe(false)
})
