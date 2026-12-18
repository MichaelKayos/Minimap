import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { splitHead } from '@src/shared/frontmatter'
import { handoffText, type HandoffContent } from '@src/shared/studio/handoff'
import { readHandoffBody } from '@src/shared/studio/handoff-result'
import { withAgentNote } from '@src/shared/studio/handoff-result-write'

const de = messagesFor('de').studio.handoff.document
const en = messagesFor('en').studio.handoff.document
const words = [de, en]
const first = 'an-01m9j631vryj1tbam6'
const second = 'an-01m9j6fccr5vx1ywcy'

const content: HandoffContent = {
  id: 'ho-01m9j8wh4r6m9wcn36',
  prototype: { id: 'pr-01m9fh5nt0garhjtdh', name: 'Kundenliste' },
  createdAt: '2026-12-11T10:02:55.000Z',
  instruction: 'Überarbeite die Kundenliste.',
  items: [
    { no: '01', note: { id: first, revision: 2, route: '/k', viewport: { width: 1440, height: 900 }, comment: 'A.' } },
    { no: '02', note: { id: second, revision: 1, route: '/k', viewport: { width: 390, height: 844 }, comment: 'B.' } }
  ]
}

const read = (text: string) => readHandoffBody(splitHead(text)!.body, words, [first, second])

describe('Agentennotiz aus report_result in die Auftragsdatei schreiben (S8)', () => {
  it('schreibt sie so, dass das Lesen sie wiederfindet, ohne den Hinweis der App', () => {
    const text = handoffText(content, { ...de, resultHint: de.toolHint })
    const written = withAgentNote(text, de, words, {
      note: first,
      change: 'Knopf größer',
      files: ['index.html', 'styles.css'],
      openPoints: ['Farbe'],
      check: 'Im Browser angesehen'
    })
    expect(written).not.toContain(de.toolHint)
    expect(read(written).result?.notes).toEqual([
      {
        note: first,
        agent: { change: 'Knopf größer', files: 'index.html, styles.css', check: 'Im Browser angesehen', open: 'Farbe' }
      }
    ])
    expect(read(written).frozen).toHaveLength(2)
  })

  it('ersetzt eine frühere Notiz derselben Rückmeldung und behält die anderen', () => {
    const once = withAgentNote(handoffText(content, de), de, words, { note: first, change: 'Eins' })
    const twice = withAgentNote(once, de, words, { note: second, change: 'Zwei' })
    const again = withAgentNote(twice, de, words, { note: first, change: 'Drei' })
    expect(read(again).result?.notes).toEqual([
      { note: first, agent: { change: 'Drei' } },
      { note: second, agent: { change: 'Zwei' } }
    ])
    expect(again.match(new RegExp(first, 'g'))).toHaveLength(3)
  })

  it('legt „Ergebnis“ an, wenn die Überschrift fehlt, und behält CRLF', () => {
    const text = handoffText(content, de)
      .replace(/## Ergebnis[\s\S]*$/, '')
      .replace(/\n/g, '\r\n')
    const written = withAgentNote(text, en, words, { note: second, change: 'Done' })
    expect(written).toContain('\r\n## Result\r\n')
    expect(written).not.toMatch(/[^\r]\n/)
    expect(read(written).result?.notes).toEqual([{ note: second, agent: { change: 'Done' } }])
  })

  it('lässt Text nach dem Ergebnis stehen', () => {
    const text = `${handoffText(content, de)}\n## Anhang\n\nbleibt\n`
    const written = withAgentNote(text, de, words, { note: first, change: 'X' })
    expect(written.endsWith('## Anhang\n\nbleibt\n')).toBe(true)
    expect(read(written).result?.notes[0]).toMatchObject({ note: first, agent: { change: 'X' } })
  })
})
