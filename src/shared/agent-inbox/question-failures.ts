/**
 * Rückfragen des Autopiloten, deren Antwort sicher nicht hinausging (cli-aufrufe/57): je Nachricht der Grund, mit dem
 * Wort aus `failures.refusals`. `run-ended`: Der Lauf des Autopiloten war schon zu Ende (agent-inbox/13). Die
 * Unterhaltung zeigt den Grund an der Frage.
 */
import * as v from 'valibot'
import { RUN_REFUSALS } from '../cli-calls/types'

export const QUESTION_FAILURES = [...RUN_REFUSALS, 'run-ended'] as const
export type QuestionFailure = (typeof QUESTION_FAILURES)[number]
export const questionFailuresSchema = v.record(v.string(), v.picklist(QUESTION_FAILURES))
export type QuestionFailures = v.InferOutput<typeof questionFailuresSchema>
