// native-agent-sessions/57: Die Zeile der Zeitleiste trägt Text und Zustand einer Antwort selbst.
import { describe, expect, it } from 'vitest'
import { createAnswerPlacement, type AnswerRow } from '@src/renderer/src/sessions/native-answer-timeline'

type Other = { id: string; kind: 'event' }

describe('Antworten in der Zeitleiste', () => {
  it('sammelt Fragmente in einer laufenden Zeile und beendet sie', () => {
    const rows: (AnswerRow | Other)[] = []
    const answers = createAnswerPlacement(rows)
    answers.write('a1', 'Erst ')
    answers.write('a2', 'dann')
    expect(rows).toEqual([{ id: 'a1', kind: 'assistant', text: 'Erst dann', state: 'streaming' }])
    answers.end()
    expect(rows).toEqual([{ id: 'a1', kind: 'assistant', text: 'Erst dann', state: 'done' }])
  })

  it('ersetzt die Zeile, statt sie zu verändern, damit eine Kopie ihren Stand behält', () => {
    const rows: (AnswerRow | Other)[] = []
    const answers = createAnswerPlacement(rows)
    answers.write('a1', 'Erst ')
    const frozen = [...rows]
    answers.write('a2', 'dann')
    answers.end()
    expect(frozen).toEqual([{ id: 'a1', kind: 'assistant', text: 'Erst ', state: 'streaming' }])
    expect(rows[0]).not.toBe(frozen[0])
  })

  it('beginnt nach dem Ende eine neue Antwort und lässt ein doppeltes Ende folgenlos', () => {
    const rows: (AnswerRow | Other)[] = []
    const answers = createAnswerPlacement(rows)
    answers.write('a1', 'Eins')
    answers.end()
    rows.push({ id: 'e2', kind: 'event' })
    answers.end()
    answers.write('a3', 'Zwei')
    expect(rows).toEqual([
      { id: 'a1', kind: 'assistant', text: 'Eins', state: 'done' },
      { id: 'e2', kind: 'event' },
      { id: 'a3', kind: 'assistant', text: 'Zwei', state: 'streaming' }
    ])
  })

  it('weiß, ob die offene Antwort die letzte Zeile ist', () => {
    const rows: (AnswerRow | Other)[] = []
    const answers = createAnswerPlacement(rows)
    expect(answers.last()).toBe(false)
    answers.write('a1', 'Text')
    expect(answers.last()).toBe(true)
    rows.push({ id: 'e2', kind: 'event' })
    expect(answers.last()).toBe(false)
    answers.reset()
    answers.write('a3', 'Neu')
    expect(rows.at(-1)).toEqual({ id: 'a3', kind: 'assistant', text: 'Neu', state: 'streaming' })
  })

  it('beginnt eine neue Antwort, wenn an der Stelle der offenen keine Antwort mehr steht', () => {
    const rows: (AnswerRow | Other)[] = []
    const answers = createAnswerPlacement(rows)
    answers.write('a1', 'Eins')
    rows.length = 0
    rows.push({ id: 'e1', kind: 'event' })
    answers.write('a2', 'Zwei')
    expect(rows).toEqual([
      { id: 'e1', kind: 'event' },
      { id: 'a2', kind: 'assistant', text: 'Zwei', state: 'streaming' }
    ])
  })
})
