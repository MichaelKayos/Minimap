// Testdaten für Quizregeln: Aufgaben je Typ und ein Versuch, gebunden an eine Fassung.
import type { CheckpointView } from '@src/shared/interactions/checkpoint'
import { readQuiz, type Quiz } from '@src/shared/interactions/quiz-model'
import { quizKeyFingerprint, scoreAttempt, type QuizScore } from '@src/shared/interactions/quiz-scoring'

type Attempt = NonNullable<CheckpointView['attempt']>

/** Das Quiz zu `raw`; ungültige Testdaten werfen. */
export function quiz(raw: unknown): Quiz {
  const read = readQuiz(raw)
  if ('reason' in read) throw new Error(`Ungültiges Testquiz: ${read.reason} ${read.path ?? ''}`)
  return read.quiz
}

const options = (...ids: string[]) => ids.map((id) => ({ id, label: id }))

export const single = {
  id: 'warten',
  kind: 'single',
  points: 1,
  options: options('frist', 'abbruch', 'fehler'),
  correct: 'frist'
}

export const trueFalse = { id: 'lokal', kind: 'true_false', points: 1, correct: true }

export const multiple = {
  id: 'pflicht',
  kind: 'multiple',
  points: 2,
  options: options('a', 'b', 'c', 'd'),
  correct: ['a', 'b']
}

export const shortText = {
  id: 'kuerzel',
  kind: 'short_text',
  points: 1,
  accepted: ['MCP'],
  normalize: { locale: 'de', case: 'ignore', whitespace: 'collapse', diacritics: 'exact' }
}

export const number = {
  id: 'frist',
  kind: 'number',
  points: 1,
  value: '2.5',
  tolerance: '0.1',
  units: ['s', 'sek'],
  unitRequired: true,
  decimalSeparator: 'either'
}

export const freeText = { id: 'begruendung', kind: 'free_text', points: 3 }

/** Ein Quiz der Fassung `version` mit den Aufgaben in dieser Reihenfolge. */
export const quizOf = (tasks: unknown[], extra: Record<string, unknown> = {}): Quiz =>
  quiz({ quizId: 'agentenwissen', version: 1, tasks, ...extra })

/** Ein Versuch über alle Aufgaben des Quiz in Modellreihenfolge. */
export function attemptOf(model: Quiz, answers: Record<string, unknown>, extra: Partial<Attempt> = {}): Attempt {
  return {
    attemptId: 'versuch-1',
    quizVersion: model.version,
    keyFingerprint: quizKeyFingerprint(model),
    order: model.tasks.map((task) => task.id),
    hints: [],
    answers,
    ...extra
  }
}

/** Das Ergebnis zu einer Aufgabe allein; Abweisungen werfen. */
export function scored(task: unknown, answer: unknown, extra: Partial<Attempt> = {}): QuizScore {
  const model = quizOf([task])
  const id = model.tasks[0]?.id ?? ''
  const result = scoreAttempt(model, attemptOf(model, answer === undefined ? {} : { [id]: answer }, extra))
  if ('reason' in result) throw new Error(`Abgewiesen: ${result.reason}`)
  return result
}

/** Punkte der einzigen Aufgabe in Hundertstel und ihr Stand. */
export function taskOf(task: unknown, answer: unknown, extra: Partial<Attempt> = {}) {
  const result = scored(task, answer, extra)
  if (result.state === 'no_scorable_tasks') throw new Error('Keine bewertbaren Aufgaben')
  const [first] = result.tasks
  if (!first) throw new Error('Keine Aufgabe im Ergebnis')
  return { status: first.status, score: first.score, possible: first.possible }
}
