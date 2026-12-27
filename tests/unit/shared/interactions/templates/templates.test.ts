// Ticket 13: Die elf Standardvorlagen sind geprüfte Beispieldaten. Jede läuft offline durch denselben Weg wie
// create_interaction (Kurztyp, Compose-Baum, Nutzschema), das Quiz zusätzlich durch die Modellprüfung aus 12, und
// ihr genannter Rückgabewert ist ein gültiges Ereignis, beim Entscheiden eine gültige Antwort auf den Inhalt.
import { describe, expect, it } from 'vitest'
import { readEvent } from '@src/shared/interactions/events'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { CONTENT_TYPES } from '@src/shared/interactions/mcp-results'
import { checkContentModel, checkQuiz } from '@src/shared/interactions/model-check'
import { quickAnswerProblem } from '@src/shared/interactions/quick/read'
import { quizModelOf, type QuizContent } from '@src/shared/interactions/quick/quiz-content'
import { STANDARD_TEMPLATES, templateOf } from '@src/shared/interactions/templates'
import { normalizeSearch } from '@src/shared/interactions/templates/search'

const envelope = { contract: 1, interactionId: 'i1', version: 1, sequence: 1, eventId: 'e1' }

describe('Standardvorlagen', () => {
  it('sind die zehn Anwendungsfälle aus Q42 und das Quiz, jede ID einmal', () => {
    expect(STANDARD_TEMPLATES.map((template) => template.id)).toEqual([
      'decision',
      'compare',
      'grilling',
      'architecture',
      'wizard',
      'ranking',
      'review',
      'report',
      'matrix',
      'diff',
      'quiz'
    ])
  })

  it('trennen Entscheidungen, Quiz und Bericht nach Ziel; Quiz und Bericht sind informativ', () => {
    const goals = Object.fromEntries(STANDARD_TEMPLATES.map((template) => [template.id, template.goal]))
    expect(goals).toMatchObject({ quiz: 'quiz', report: 'report', decision: 'decision', matrix: 'decision' })
    expect(STANDARD_TEMPLATES.filter((template) => template.goal === 'decision')).toHaveLength(9)
    for (const template of STANDARD_TEMPLATES)
      expect(template.mode, template.id).toBe(template.goal === 'decision' ? 'blocking' : 'informational')
  })

  it.each(STANDARD_TEMPLATES.map((template) => [template.id, template] as const))(
    '%s läuft durch die Prüfung von create_interaction',
    (_id, template) => {
      expect(CONTENT_TYPES).toContain(template.content.type)
      const read = readCreateRequest({
        requestKey: `${template.id}-1`,
        purpose: template.goal,
        mode: template.mode,
        content: template.content
      })
      expect(read).not.toHaveProperty('reason')
      expect(read).toMatchObject({ purpose: template.goal, mode: template.mode })
      expect(checkContentModel(template.content)).toEqual({ skipped: 'not_applicable' })
    }
  )

  it.each(STANDARD_TEMPLATES.map((template) => [template.id, template] as const))(
    '%s nennt einen gültigen Rückgabewert',
    (_id, template) => {
      const event = readEvent({ ...envelope, kind: template.returns.kind, payload: template.returns.example })
      expect(event).not.toHaveProperty('reason')
      expect(template.returns.fields.length).toBeGreaterThan(0)
      if (template.returns.kind === 'answer')
        expect(quickAnswerProblem(template.content, template.returns.example, '/payload')).toBeUndefined()
    }
  )

  it.each(STANDARD_TEMPLATES.map((template) => [template.id, template] as const))(
    '%s gibt nur vorhandene Felder frei, nie den Typ, und hat normalisierte Suchwörter',
    (_id, template) => {
      expect(template.fields.length).toBeGreaterThan(0)
      expect(template.fields).not.toContain('type')
      for (const field of template.fields) expect(Object.keys(template.content)).toContain(field)
      for (const keyword of template.keywords) expect(normalizeSearch(keyword)).toBe(keyword)
      expect(template.useCase.length).toBeGreaterThan(20)
    }
  )

  it('das Quiz ist ab Fassung 2 der Inhaltstyp quiz und besteht die Modellprüfung aus 12', () => {
    const quiz = STANDARD_TEMPLATES.find((template) => template.id === 'quiz')!
    expect(quiz).toMatchObject({ version: 2, content: { type: 'quiz' } })
    const read = readCreateRequest({ requestKey: 'k1', content: quiz.content })
    expect(read).not.toHaveProperty('reason')
    const model = quizModelOf(quiz.content as unknown as QuizContent)!
    expect(checkQuiz(model)).toEqual([])
    expect(model.tasks.map((task) => task.kind)).toEqual(['single', 'multiple', 'number', 'short_text'])
    // Lernmodus: jede Aufgabe hat Hinweis, Erklärung und Beleg.
    for (const item of (quiz.content as unknown as QuizContent).items)
      expect(item).toMatchObject({
        hint: expect.any(String),
        explanation: expect.any(String),
        evidence: expect.any(String)
      })
  })

  it('ein Quiz mit Lösung außerhalb der Optionen wird abgewiesen', () => {
    const quiz = STANDARD_TEMPLATES.find((template) => template.id === 'quiz')!
    const broken = structuredClone(quiz.content) as unknown as QuizContent
    broken.items[0]!.correct = ['missing']
    expect(readCreateRequest({ requestKey: 'k1', content: broken })).toMatchObject({
      reason: 'invalid_input',
      path: '/content/items/0/correct/0',
      rule: 'known_option'
    })
  })
})

describe('templateOf', () => {
  it('liefert genau die genannte Fassung', () => {
    expect(templateOf('matrix', 1)).toMatchObject({ id: 'matrix', version: 1 })
  })

  it('weist eine unbekannte ID und eine andere Fassung geschlossen ab, ohne auf die neueste auszuweichen', () => {
    expect(templateOf('kanban', 1)).toEqual({ reason: 'unsupported', path: '/id' })
    expect(templateOf('matrix', 2)).toEqual({ reason: 'unsupported', path: '/version' })
  })
})
