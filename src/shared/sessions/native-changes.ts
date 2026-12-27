import * as v from 'valibot'
import { filledEntry } from '../contract/values'
import { cwd, identifier, nativeSessionId, sequence } from './native-values'

export const changeQuery = v.strictObject({
  sessionId: nativeSessionId,
  scope: v.picklist(['turn', 'session', 'worktree']),
  commandId: v.optional(identifier),
  since: v.optional(v.literal(true))
})
const action = v.picklist(['stage', 'unstage', 'revert'])
export const changeRequest = v.strictObject({
  ...changeQuery.entries,
  entry: filledEntry,
  version: identifier,
  action,
  hunk: v.optional(sequence)
})
const lines = v.array(v.string())
const hunk = v.strictObject({ start: sequence, removed: lines, added: lines })
const text = v.nullable(v.pipe(v.string(), v.maxLength(131072)))
const file = v.strictObject({
  entry: filledEntry,
  sequence: v.nullable(sequence),
  state: v.picklist(['modified', 'added', 'deleted', 'unavailable']),
  origin: v.picklist(['agent', 'mixed', 'workspace']),
  version: identifier,
  before: text,
  after: text,
  hunks: v.array(hunk),
  actions: v.array(action)
})
export const nativeChangesResult = v.strictObject({
  cwd,
  partial: v.boolean(),
  files: v.array(file),
  turns: v.array(v.strictObject({ commandId: identifier, prompt: v.string() }))
})
export type NativeChangeSet = v.InferOutput<typeof nativeChangesResult>
export type ChangeQuery = v.InferOutput<typeof changeQuery>
export type ChangeRequest = v.InferOutput<typeof changeRequest>
export type ChangeFile = v.InferOutput<typeof file>
export type ChangeHunk = v.InferOutput<typeof hunk>
export type ChangeAction = v.InferOutput<typeof action>
