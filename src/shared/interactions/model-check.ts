/**
 * Die Prüfung der Fachdaten einer Seite vor der Veröffentlichung (agent-driven-interactions/12,
 * vertrag.md „Beim Veröffentlichen unbekannte Ziele, Zyklen, unerreichbare Pflichtaufgaben,
 * widersprüchliche Lösungen, ungültige Gewichte … ablehnen“). Die Regeln kommen aus 26
 * (`question-model.ts`) und 27 (`quiz-model.ts`); hier werden sie zu Befunden der Vorschau statt
 * zu einem ersten Abweis, damit der Agent alle auf einmal sieht. Rein und ohne Wurf.
 *
 * - `cycle` und `invalid_jump` meldet `resolveActive` an der Frage mit der Bedingung; ein Kreis
 *   steht an einem seiner Mitglieder.
 * - `unreachable_required`: eine Pflichtfrage ohne eigenen Fehler, deren Kette von Bedingungen
 *   auf keinem Weg aufgeht (sie hängt an einem Fehler oder an einem Kreis).
 * - `contradictory_scoring`: eine Schwelle zum Bestehen ohne eine Aufgabe (leerer Nenner). Ungültige
 *   Gewichte und Lösungen außerhalb der Optionen weist schon die Form ab (`invalid_model`); eine Obergrenze
 *   der Teilpunkte unter 100 % ist nach 27 gewollt („richtig“ mit gedeckelten Punkten) und kein Befund.
 *
 * Aufgerufen wird die Prüfung, sobald ein Inhaltstyp Fragepfade oder ein Quiz trägt (28, 46); eine
 * Custom-Seite hat heute keine, die Prüfung `model` steht dort als ausgelassen im Bericht.
 */
import { isRecord } from '../util/as-object'
import type { CheckOutcome, FindingInput } from './publication-report'
import { readQuestionModel, resolveActive, type Question, type QuestionModel } from './question-model'
import { pathModelOf, readQuizForm, type Quiz } from './quiz-model'

/** Ob die Kette der Bedingungen einer Frage auf einem Weg aufgehen kann. */
function reachable(byId: ReadonlyMap<string, Question>, question: Question, seen: Set<string>): boolean {
  const when = question.when
  if (!when) return true
  const target = byId.get(when.step)
  if (!target?.options.some((option) => option.id === when.equals) || seen.has(target.id)) return false
  seen.add(question.id)
  return reachable(byId, target, seen)
}

/** Kreise, ungültige Sprünge und unerreichbare Pflichtfragen eines Fragemodells, in Modellreihenfolge. */
export function checkQuestionModel(model: QuestionModel): FindingInput[] {
  const { problems } = resolveActive(model, () => undefined)
  const problemOf = new Map(problems.map((problem) => [problem.questionId, problem.reason]))
  const byId = new Map(model.questions.map((question) => [question.id, question]))
  const found: FindingInput[] = []
  for (const question of model.questions) {
    const problem = problemOf.get(question.id)
    if (problem) found.push({ kind: problem === 'cycle' ? 'cycle' : 'invalid_jump', at: question.id })
    else if (question.required && !reachable(byId, question, new Set([question.id])))
      found.push({ kind: 'unreachable_required', at: question.id })
  }
  return found
}

/** Eine Schwelle zum Bestehen ohne Aufgabe: Der Nenner bleibt leer, ein Bestehen gibt es nie (27). */
const scoringOf = (quiz: Quiz): FindingInput[] =>
  quiz.passPercent !== undefined && quiz.tasks.length === 0 ? [{ kind: 'contradictory_scoring' }] : []

/** Die Befunde eines Quiz aus fremden Daten; eine falsche Form ist `invalid_model` mit dem Feldpfad. */
export function checkQuiz(raw: unknown): FindingInput[] {
  const read = readQuizForm(raw)
  if ('reason' in read) return [{ kind: 'invalid_model', ...(read.path !== undefined && { at: read.path }) }]
  return [...checkQuestionModel(pathModelOf(read.quiz)), ...scoringOf(read.quiz)]
}

/**
 * Die Prüfung `model` für einen Inhalt: ein Quiz unter `quiz`, Fragepfade unter `model` (`{ questions }`);
 * ohne beides ausgelassen (`not_applicable`), wie heute bei jeder Custom-Seite.
 */
export function checkContentModel(content: unknown): CheckOutcome {
  if (!isRecord(content)) return { skipped: 'not_applicable' }
  if (content['quiz'] !== undefined) return checkQuiz(content['quiz'])
  if (content['model'] === undefined) return { skipped: 'not_applicable' }
  const read = readQuestionModel(content['model'])
  if ('reason' in read) return [{ kind: 'invalid_model', ...(read.path !== undefined && { at: read.path }) }]
  return checkQuestionModel(read.model)
}
