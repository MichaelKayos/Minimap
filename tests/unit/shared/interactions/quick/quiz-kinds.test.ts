// Ticket 39: Zuordnung, Reihenfolge, Lückentext und Bildmarkierung im Inhaltstyp quiz. Abbildung auf das Modell aus
// 27, Fachregeln mit Pfad unter /content/items und ein Rahmen, der keine Lösung verrät.
import kinds from '@fixtures/agent-driven-interactions/quick/quiz-kinds.json'
import { describe, expect, it } from 'vitest'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { quizModelOf, type QuizContent } from '@src/shared/interactions/quick/quiz-content'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { applyQuizAction } from '@src/shared/interactions/quiz-run'
import { quizRunView } from '@src/shared/interactions/quiz-run-view'
import { ok } from '../interactions.testutil'

const content = ok(readCreateRequest(kinds.full)).content as QuizContent

describe('quiz (39): neue Aufgabenarten im Inhalt', () => {
  it('liest das Beispiel und bildet jede Art auf das Modell ab', () => {
    const model = quizModelOf(content)!
    expect(model.tasks.map((task) => [task.id, task.kind])).toEqual([
      ['roles', 'matching'],
      ['flow', 'ordering'],
      ['gaps', 'cloze'],
      ['images', 'true_false'],
      ['figure', 'hotspot']
    ])
    expect(model.tasks[0]).toMatchObject({
      prompts: [
        { id: 'wait', match: 'mcp' },
        { id: 'show', match: 'frame' },
        { id: 'keep', match: 'store' }
      ],
      options: [{ id: 'frame' }, { id: 'store' }, { id: 'mcp' }, { id: 'terminal' }]
    })
    expect(model.tasks[1]).toMatchObject({ items: [{ id: 'answer' }, { id: 'create' }, { id: 'ack' }, { id: 'show' }] })
    expect(model.tasks[2]).toMatchObject({ normalize: { case: 'ignore', whitespace: 'collapse' } })
    expect(model.tasks[4]).toMatchObject({
      regions: [{ id: 'agent' }, { id: 'server' }, { id: 'frame' }, { id: 'guest' }]
    })
  })

  it.each(kinds.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const raw = { type: 'quiz', title: 'Neu', items: [row.item] }
    expect(readCreateRequest({ requestKey: 'k1', content: raw })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })
})

describe('quiz (39): Rahmen ohne Lösung', () => {
  const frame = quickFrameOf(content)!.quiz!

  it('zeigt Vorgaben, Einträge in der Reihenfolge des Autors, Lückentext und Bereiche', () => {
    const [roles, flow, gaps, , figure] = frame.tasks
    expect(roles).toMatchObject({
      kind: 'matching',
      prompts: [
        { id: 'wait', label: 'Auf eine Antwort warten' },
        { id: 'show', label: 'Die Frage zeigen' },
        { id: 'keep', label: 'Den Entwurf behalten' }
      ]
    })
    expect(flow?.options?.map((option) => option.id)).toEqual(['answer', 'create', 'ack', 'show'])
    expect(gaps?.segments).toEqual([
      { text: 'Liefert ' },
      { gap: 'tool' },
      { text: ' den Zustand ' },
      { gap: 'state' },
      { text: ', fragt der Agent nicht erneut.' }
    ])
    expect(figure).toMatchObject({
      kind: 'hotspot',
      image: { path: 'quiz-schaubild.svg', alt: 'Schaubild mit Agent, MCP-Server, App-Rahmen und Gast' },
      options: [
        { id: 'agent', label: 'Agent' },
        { id: 'server', label: 'MCP-Server' },
        { id: 'frame', label: 'App-Rahmen' },
        { id: 'guest', label: 'Gast' }
      ]
    })
    expect(figure?.regions?.[0]).toEqual({ id: 'agent', x: 20, y: 100, width: 200, height: 300 })
  })

  it('verrät weder Zuordnung noch Folge noch Lückentext noch richtige Bereiche, auch nicht im Selbsttest vor der Abgabe', () => {
    const shown = JSON.stringify(frame)
    for (const secret of ['"match"', '"correct"', 'wait_for_response', '"accepted"', 'pending'])
      expect(shown).not.toContain(secret)
    const quiz = quizModelOf(content)!
    const started = applyQuizAction(quiz, {}, { type: 'start', mode: 'test' })
    if ('reason' in started) throw new Error(started.reason)
    const view = JSON.stringify(quizRunView(content, quiz, started.run))
    for (const secret of ['solution', 'wait_for_response', 'pending', 'explanation']) expect(view).not.toContain(secret)
  })
})
