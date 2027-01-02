import * as v from 'valibot'
import {
  nativeSessionId as sessionId,
  identifier,
  nativeReason,
  providerId,
  accountId,
  options,
  cwd,
  runId
} from './native-values'
import { changeQuery } from './native-changes'
export const parentLink = v.strictObject({
  sessionId,
  id: identifier,
  kind: v.picklist(['task', 'review', 'handoff', 'fork', 'automation']),
  failure: v.optional(nativeReason)
})
const short = v.pipe(v.string(), v.maxLength(500))
const excerpt = v.pipe(v.string(), v.maxLength(16000))
const kind = v.picklist(['task', 'review'])
const key = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const evidence = v.strictObject({
  key,
  kind: v.picklist(['change', 'check']),
  label: short,
  text: excerpt,
  partial: v.boolean()
})
export const teamEvidence = v.strictObject({ items: v.array(evidence), partial: v.boolean() })
export const teamLaunch = v.strictObject({
  sessionId,
  id: identifier,
  kind,
  goal: v.pipe(v.string(), v.maxLength(4096), v.trim(), v.nonEmpty()),
  providerId,
  accountId,
  folder: identifier,
  options,
  confirmed: v.literal(true),
  evidence: v.optional(
    v.strictObject({ query: changeQuery, keys: v.pipe(v.array(key), v.nonEmpty(), v.maxLength(30)) })
  )
})
export const teamMemberSchema = v.strictObject({
  unstarted: v.optional(v.literal(true)),
  id: identifier,
  sessionId,
  providerId,
  kind,
  cwd,
  title: v.string(),
  state: v.picklist(['running', 'waiting', 'failed', 'interrupted', 'completed', 'unknown']),
  failure: v.optional(nativeReason),
  runId: v.optional(runId),
  pending: v.number(),
  activity: short,
  result: excerpt,
  partial: v.boolean(),
  files: v.array(v.string())
})
export const teamState = v.strictObject({ parent: v.optional(sessionId), members: v.array(teamMemberSchema) })
export type TeamLaunch = v.InferOutput<typeof teamLaunch>
export type TeamMember = v.InferOutput<typeof teamMemberSchema>
export type TeamState = v.InferOutput<typeof teamState>
export type TeamEvidence = v.InferOutput<typeof teamEvidence>
export function teamPrompt(goal: string, items: TeamEvidence['items']) {
  return [goal.trim(), ...items.map((item) => item.label + '\n' + item.text)].join('\n\n')
}
