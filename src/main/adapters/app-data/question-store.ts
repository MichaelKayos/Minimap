/**
 * Der Speicher der Rückfragen des Autopiloten (agent-inbox/13): je Umgebung eine Liste in
 * `userData/autopilot-questions.json`. Lesen, Vergleich und Kürzen teilt er mit `decision-store.ts`
 * (`waiting-runs.ts`). Er weiß nach einem Neustart, welche Zeile schon gefragt und welche Antwort schon gesendet ist.
 */
import * as v from 'valibot'
import { QUESTION_FAILURES } from '../../../shared/agent-inbox/question-failures'
import { orUndefined } from '../../../shared/util/lenient'
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { finishedQuestion, QUESTION_PHASES, type AutopilotQuestionRuns } from '../../ports/autopilot-questions'
import type { Logger } from '../../ports/logger'
import { folderEntries } from './folder-entries'
import { text, waitingRunFields, waitingRuns } from './waiting-runs'

const runSchema = v.object({
  ...waitingRunFields,
  threadId: text(200),
  questionId: text(200),
  line: v.pipe(v.number(), v.integer(), v.minValue(1)),
  phase: v.picklist(QUESTION_PHASES),
  failure: orUndefined(v.picklist(QUESTION_FAILURES)),
  answer: v.optional(v.object({ id: text(200), body: v.string() }))
})

export function createAutopilotQuestionStore(
  appData: AppData,
  log: Pick<Logger, 'error'>,
  platform: PathPlatform
): AutopilotQuestionRuns {
  const entries = folderEntries(appData, APP_FILES.autopilotQuestions, { platform, log, name: 'autopilot.questions' })
  const runs = waitingRuns(entries, runSchema, finishedQuestion)
  return {
    list: runs.list,
    find: async (root, questionId) => (await runs.list(root)).find((run) => run.questionId === questionId),
    update: runs.update,
    register: (root, request) =>
      runs.register(
        root,
        (run) => run.questionId === request.questionId,
        () => ({ ...request, phase: 'active' })
      )
  }
}
