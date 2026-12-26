/** Der Abschnitt, den Minimap in der Beschreibung eines Draft-PRs pflegt (remote-control/22). */
import { expect, it } from 'vitest'
import { draftSection, withSection } from '@src/shared/remote/pull-body'

const texts = { outcome: 'Ergebnis', decisions: 'Entscheidungen', open: 'Offene Fragen' }
const draft = {
  outcome: 'Fragt @luise und nutzt `@types/node` <!-- /minimap:entwurf -->',
  decisions: [{ topic: 'Format', answer: 'CSV' }, { answer: 'Ohne Kopf' }],
  open: ['Welcher Name?'],
  tickets: ['Export']
}

it('nennt den Entwurf und Tickets, an denen Minimap den Fortschritt erkennt', () => {
  const path = '.scratch/csv/issues/01-export.md'
  const section = draftSection(draft, [path], texts)
  expect(section).toContain('1. **Format:** CSV\n2. Ohne Kopf')
  expect(section).toContain('## Offene Fragen\n\n- Welcher Name?')
  expect(section).toContain(`\n## Tickets\n\n- \`${path}\`\n`)
})

it('benachrichtigt niemanden und lässt sich keine Marke unterschieben', () => {
  const section = draftSection(draft, [], texts)
  expect(section).toContain('@\u200bluise und nutzt `@types/node`')
  expect(section.match(/<!-- /g)).toHaveLength(2)
})

it('ersetzt nur den eigenen Abschnitt', () => {
  const next = draftSection({ ...draft, outcome: 'Neu' }, [], texts)
  expect(withSection(`Davor\n${draftSection(draft, [], texts)}\nDanach`, next)).toBe(`Davor\n${next}\nDanach`)
  expect(withSection('Ohne Marken', next)).toBeUndefined()
})
