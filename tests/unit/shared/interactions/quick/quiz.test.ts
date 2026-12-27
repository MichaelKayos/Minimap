// Ticket 28: Inhaltstyp quiz. Abbildung von `items` auf das Modell aus 27, Fachregeln mit Pfad unter
// /content/items, Rahmen ohne Lösung und keine Antwort an den Agenten.
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { quizModelOf, type QuizContent } from '@src/shared/interactions/quick/quiz-content'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { iid, ok, owner } from '../interactions.testutil'

const contentOf = (raw: unknown): QuizContent => {
  const read = ok(readCreateRequest({ requestKey: 'k1', content: raw }))
  return read.content as QuizContent
}

describe('quiz: Form und Fachregeln', () => {
  it('liest das Beispiel des Kurzformats als informatives Quiz mit eigenem Zweck', () => {
    const opened = openInteraction(iid('i28'), owner, ok(readCreateRequest(quiz.example)))
    expect(opened).toMatchObject({ level: 'quick', purpose: 'quiz', mode: 'informational', title: 'Agentenwissen' })
    expect(opened.state).toBe('published')
  })

  it.each(quiz.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest({ requestKey: 'k1', content: row.content })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })

  it('nimmt kein eigenes Nutzschema und keine Antwort an', () => {
    const type = quickTypeOf('quiz')!
    expect(type.fitsSchema?.(quiz.example.content, { type: 'object' })).toBe(false)
    expect(type.checkAnswer(quiz.example.content, {}, '/payload')).toMatchObject({ reason: 'invalid_input' })
    expect(type.answer(quiz.example.content, { optionId: 'none' })).toBeUndefined()
  })
})

describe('quiz: Abbildung von items auf das Modell aus 27', () => {
  it('leitet die Art aus correct ab: eine ID Einzelwahl, mehrere Mehrfachwahl, Wahrheitswert Wahr/Falsch', () => {
    const model = quizModelOf(
      contentOf({
        type: 'quiz',
        title: 'Arten',
        items: [
          { id: 'a', question: 'A?', options: quiz.example.content.items[0]!.options, correct: ['none'] },
          { id: 'b', question: 'B?', options: quiz.example.content.items[0]!.options, correct: ['none', 'one'] },
          { id: 'c', question: 'C?', correct: false }
        ]
      })
    )!
    expect(model.tasks.map((task) => [task.id, task.kind])).toEqual([
      ['a', 'single'],
      ['b', 'multiple'],
      ['c', 'true_false']
    ])
    expect(model.tasks[0]).toMatchObject({ correct: 'none', points: 1 })
    expect(model).toMatchObject({ quizId: 'quiz', version: 1 })
  })

  it('setzt die Vorgaben für Kurztext und Zahl und übernimmt Kennung, Fassung, Grenze und Punkte', () => {
    const model = quizModelOf(contentOf(quiz.full.content))!
    expect(model).toMatchObject({ quizId: 'agentenwissen', version: 2, passPercent: 75 })
    const byId = new Map(model.tasks.map((task) => [task.id, task]))
    expect(byId.get('protocol')).toMatchObject({
      kind: 'short_text',
      points: 2,
      normalize: { case: 'ignore', whitespace: 'collapse', diacritics: 'exact' }
    })
    expect(byId.get('status')).toMatchObject({ tolerance: '0', unitRequired: false, decimalSeparator: 'either' })
    expect(byId.get('why')).toMatchObject({ kind: 'free_text' })
  })

  it('meldet ungültige Werte des Modells an der Aufgabe im Inhalt', () => {
    const content = structuredClone(quiz.full.content)
    Object.assign(content.items[3]!, { value: '1e5' })
    expect(readCreateRequest({ requestKey: 'k1', content })).toMatchObject({
      reason: 'invalid_input',
      path: '/content/items/3/value'
    })
  })
})

describe('quiz: Rahmen ohne Lösung', () => {
  it('zeigt Fragen, Optionen, Einheit und ob es einen Hinweis gibt, aber keine Lösung, Erklärung oder Beleg', () => {
    const frame = quickFrameOf(contentOf(quiz.full.content))!
    expect(frame.quiz).toMatchObject({ goal: expect.any(String), passPercent: 75 })
    expect(frame.quiz!.tasks[0]).toEqual({
      id: 'delivery',
      kind: 'single',
      question: 'Ein MCP-Warteaufruf endet ohne Antwort. Was ist passiert?',
      points: 1,
      options: [
        { id: 'declined', label: 'Die Frage ist abgelehnt.' },
        { id: 'pending', label: 'Der Agent hat noch kein Ergebnis.' }
      ],
      hint: true
    })
    expect(frame.quiz!.tasks[3]).toMatchObject({ kind: 'number', units: ['Fragen'], hint: false })
    const text = JSON.stringify(frame)
    for (const secret of ['correct', 'accepted', 'explanation', 'evidence', 'Frage und Transport', 'MCP"'])
      expect(text).not.toContain(secret)
  })
})
