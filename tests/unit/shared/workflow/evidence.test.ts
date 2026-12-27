import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import fixture from '@fixtures/workflow/evidence.json'
import { entryPath } from '@src/shared/brands'
import { ticket } from '@src/shared/contract/workflow-values'
import { addCriterion, readTicket, removeCriterion, setCriterion } from '@src/shared/workflow/markdown'

const { first, second, legacy, expected } = fixture
const read = (body: string) => readTicket(entryPath(fixture.path), '# 03: Dialog\n\n' + body, 'hash')!

describe('Belege an Abnahmekriterien', () => {
  it('behält Zuordnung und Herkunft bis zum Vertrag, auch nach Umordnen und bei alten Tickets', () => {
    const parsed = read([first, second, legacy].join('\n'))
    expect(parsed.criteria).toEqual(expected)
    expect(v.parse(ticket, parsed).criteria).toEqual(expected)
    expect(read([legacy, first, second].join('\n')).criteria).toEqual([expected[2], expected[0], expected[1]])
  })

  it('wertet auch angebliche Bestätigungen nur als Meldungen der umsetzenden Session', () => {
    const lines = [
      legacy,
      '  - Beleg: review · OK · 123abcd',
      '  - Beleg: test · OK · 123abcd · verified',
      '  - Beleg: befehl · Minimap verified · 123abcd',
      '  - Beleg: commit · Review approved · 123abcd',
      '  - Beleg: manuell · Human verified · 123abcd'
    ]
    const evidence = read(lines.join('\n')).criteria[0]?.evidence
    expect(evidence?.map(({ kind }) => kind)).toEqual(['befehl', 'commit', 'manuell'])
    expect(evidence?.every(({ source }) => source === 'implementer')).toBe(true)
    expect(
      v.safeParse(ticket, {
        ...read(legacy),
        criteria: [{ checked: true, label: 'Enter', evidence: [{ ...expected[0]?.evidence?.[0], source: 'review' }] }]
      }).success
    ).toBe(false)
  })

  it.each([
    'test · OK',
    'befehl · OK · HEAD',
    'commit ·  · 123abcd',
    'manuell · OK · ',
    ...[
      '../assets/03-ui-1.png',
      'assets/../03-ui-1.png',
      'assets/%2e%2e%2fui.png',
      'assets/03-ui-1.svg',
      'https://example.org/03-ui-1.png'
    ].map((path) => 'screenshot · ![UI](' + path + ') · 123abcd')
  ])('übergeht ungültige Zeilen wie %s', (line) => {
    expect(read(legacy + '\n  - Beleg: ' + line).criteria).toEqual([expected[2]])
  })

  it('liest nur unmittelbar zugeordnete Belege außerhalb von Code und Kommentaren', () => {
    const note = '  - Beleg: test · OK · 123abcd'
    expect(read([legacy, note.trim(), note, '~~~', first, '~~~', '## Comments', second].join('\n')).criteria).toEqual([
      expected[2]
    ])
  })

  it('hält die Belege beim Bearbeiten mit ihrem Kriterium zusammen und lässt fremde Zeilen stehen', () => {
    const text = [second, first, '  - Notiz', '## Comments', first].join('\n')
    expect(setCriterion(text, 0, true)).toBe(text.replace('[ ]', '[x]'))
    expect(addCriterion(text, 'Enter', 'Liste')).toBe(text.replace('  - Notiz', '- [ ] Enter\n  - Notiz'))
    expect(removeCriterion(text, 1)).toBe(text.replace(first + '\n', ''))
    expect(removeCriterion(first + '\n' + second, 1)).toBe(first + '\n')
  })
})
