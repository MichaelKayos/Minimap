// Testdaten für Fragepfade: das Prüfbeispiel „Release planen“ aus fuehrung.md mit einer zweiten Ebene.
import { EMPTY_VIEW, type CheckpointView } from '@src/shared/interactions/checkpoint'
import { answerQuestion, confirmAnswers, type AnswerDraft } from '@src/shared/interactions/paths'
import { readQuestionModel, type QuestionModel } from '@src/shared/interactions/question-model'

/** Das Modell zu `raw`; ungültige Testdaten werfen. */
export function model(raw: unknown): QuestionModel {
  const read = readQuestionModel(raw)
  if ('reason' in read) throw new Error(`Ungültiges Testmodell: ${read.reason} ${read.path ?? ''}`)
  return read.model
}

const options = (...ids: string[]) => ids.map((id) => ({ id, label: id }))

/** Zielgruppe → Pilotdauer → Verlängerung oder Zielgruppe → Starttag; Rückmeldungen gilt immer. */
export const releaseSteps = [
  {
    id: 'zielgruppe',
    question: 'Wer erhält die erste Version?',
    options: options('pilot', 'all'),
    recommendation: 'pilot'
  },
  { id: 'feedback', question: 'Wie sammeln wir Probleme?', options: options('inbox', 'review') },
  {
    id: 'pilotdauer',
    question: 'Wie lange?',
    options: options('w1', 'w2'),
    when: { step: 'zielgruppe', equals: 'pilot' }
  },
  {
    id: 'verlaengerung',
    question: 'Verlängern?',
    options: options('ja', 'nein'),
    required: false,
    when: { step: 'pilotdauer', equals: 'w1' }
  },
  { id: 'starttag', question: 'Wann?', options: options('mon', 'fri'), when: { step: 'zielgruppe', equals: 'all' } }
]

export const release = (): QuestionModel => model({ questions: releaseSteps })

/** Beantwortet die Fragen der Reihe nach und bestätigt jede gleich danach. */
export function confirmedSteps(
  target: QuestionModel,
  steps: [string, AnswerDraft][],
  from = EMPTY_VIEW
): CheckpointView {
  let view = from
  for (const [id, draft] of steps) view = confirmAnswers(target, answerQuestion(target, view, id, draft), [id])
  return view
}

export const roundTrip = <T>(value: T): unknown => JSON.parse(JSON.stringify(value))
