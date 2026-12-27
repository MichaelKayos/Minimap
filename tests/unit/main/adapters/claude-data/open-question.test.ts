import { describe, expect, it } from 'vitest'
import fixture from '@fixtures/claude-data/open-question.json'
import { readHistory } from '@src/main/adapters/claude-data/history'

const lines: Record<string, string> = fixture.lines
const openIn = (text: string) =>
  readHistory(text).flatMap((entry) => (entry.kind === 'tool' ? (entry.questions ?? []) : []))

/** Die offene Frage aus einem Aufruf mit dieser Eingabe. */
const asked = (question: unknown, label: unknown = 'Ja', description?: unknown) =>
  openIn(
    JSON.stringify({
      type: 'assistant',
      message: {
        id: 'm',
        content: [
          {
            type: 'tool_use',
            id: 'toolu_1',
            name: 'AskUserQuestion',
            input: { questions: [{ question, options: [{ label, description }] }] }
          }
        ]
      }
    })
  )[0]

describe('Offene Frage im Transkript (remote-control/06)', () => {
  it.each(fixture.cases)('$name', ({ lines: keys, open }) => {
    expect(openIn(keys.map((key) => lines[key]).join('\n'))).toEqual(open)
  })

  it('maskiert Geheimnisse in Frage, Antwort und Beschreibung', () => {
    const secret = 'sk-ant-REDACTED'
    const found = JSON.stringify(asked(`Ist ${secret} richtig?`, secret, `Nimmt ${secret}`))
    expect(found).not.toContain('sk-ant')
    expect(found).toContain('•••')
  })

  it('kürzt lange Texte und behält die Zeilen der Frage', () => {
    const found = asked(`Erste Zeile\n${'a'.repeat(5000)}`, 'b'.repeat(5000), 'c'.repeat(5000))!
    expect(found.question).toMatch(/^Erste Zeile\na+…$/)
    expect(found.question.length).toBeLessThanOrEqual(2000)
    expect(found.options[0]!.label.length).toBeLessThanOrEqual(200)
    expect(found.options[0]!.description!.length).toBeLessThanOrEqual(500)
  })

  it('entfernt unsichtbare Zeichen', () => {
    expect(asked('Wirk\u202elich?', 'J\u200ba')).toEqual({ question: 'Wirklich?', options: [{ label: 'Ja' }] })
  })

  it('übergeht eine Frage ohne lesbaren Text und falsche Werte', () => {
    expect(asked('\u200b')).toBeUndefined()
    expect(asked(7)).toBeUndefined()
    expect(asked('Wirklich?', 7)).toBeUndefined()
  })
})
