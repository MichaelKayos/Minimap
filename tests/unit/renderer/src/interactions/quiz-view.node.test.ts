// Ticket 28: reine Hilfen des Bausteins quiz. Punkte stehen in Hundertsteln und werden in der Sprache der Oberfläche
// gezeigt; Antworten und Lösungen als Wörter; Pfade eines Pflichtfehlers nennen ihre Aufgabe.
import { describe, expect, it } from 'vitest'
import {
  attemptNumber,
  neighbours,
  pointsText,
  scoreText,
  taskOfPath,
  valueText,
  verdictText
} from '@src/renderer/src/interactions/quiz-view'
import { interactionQuiz as words } from '@src/shared/i18n/de/interaction-quiz'

const task = {
  id: 'a',
  kind: 'multiple' as const,
  question: 'Welche?',
  points: 1,
  hint: false,
  options: [
    { id: 'x', label: 'Erste' },
    { id: 'y', label: 'Zweite' }
  ]
}
const attempt = (at?: string) => ({
  attemptId: 'try-1',
  mode: 'test' as const,
  order: ['a', 'b', 'c'],
  review: false,
  marks: [],
  missing: [],
  tasks: [],
  ...(at && { at })
})

describe('quiz-view', () => {
  it('zeigt Hundertstel als Punkte in der Sprache der Oberfläche', () => {
    expect(pointsText(250, 'de')).toBe('2,5')
    expect(pointsText(300, 'en')).toBe('3')
    expect(scoreText({ state: 'final', score: 150, possible: 300 }, words, 'de')).toBe('1,5 von 3 Punkten')
    expect(scoreText({ state: 'no_scorable_tasks' }, words, 'de')).toBe('Keine bewertbaren Aufgaben')
  })

  it('nennt den Stand als Wort, offene Bewertung als vorläufig', () => {
    expect(verdictText({ state: 'final', verdict: 'failed' }, words)).toBe('Nicht bestanden')
    expect(verdictText({ state: 'provisional' }, words)).toBe('Vorläufig')
    expect(verdictText({ state: 'no_scorable_tasks' }, words)).toBe('Keine bewertbaren Aufgaben')
  })

  it('schreibt Antworten mit den Beschriftungen der Optionen, Wahr/Falsch und leere Antworten als Wort', () => {
    expect(valueText(task, ['y', 'x'], words)).toBe('Zweite · Erste')
    expect(valueText(task, true, words)).toBe('Wahr')
    expect(valueText(task, undefined, words)).toBe('Keine Antwort')
    expect(valueText(task, '42 ms', words)).toBe('42 ms')
  })

  it('findet Nachbarn in der Folge der aktiven Aufgaben', () => {
    expect(neighbours(attempt())).toEqual({ index: 0, next: 'b' })
    expect(neighbours(attempt('b'))).toEqual({ index: 1, previous: 'a', next: 'c' })
    expect(neighbours(attempt('c'))).toEqual({ index: 2, previous: 'b' })
  })

  it('liest die Aufgabe aus dem Pfad eines Pflichtfehlers und die Nummer eines Versuchs', () => {
    expect(taskOfPath('/tasks/zahl')).toBe('zahl')
    expect(taskOfPath('/version')).toBeUndefined()
    expect(attemptNumber('try-3', [])).toBe(3)
  })
})
