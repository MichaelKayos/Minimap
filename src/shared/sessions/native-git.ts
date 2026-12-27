import * as v from 'valibot'
import { cwd, nativeSessionId } from './native-values'

export const branchName = v.pipe(
  v.string(),
  v.maxLength(200),
  v.regex(/^[a-zA-Z0-9_][a-zA-Z0-9_./-]*$/),
  v.check((name) => !name.includes('..') && !name.endsWith('/') && !name.includes('//'))
)
const hash = v.pipe(v.string(), v.regex(/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/))
const version = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const base = v.nullable(branchName)
const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096), v.regex(/^[^\0\r\n\t\uFFFD]+$/))
const text = v.pipe(v.string(), v.maxLength(4096), v.regex(/^[^\0]*$/))
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(200), v.regex(/^[^\0\r\n]+$/))
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const common = { sessionId: nativeSessionId, base }
export const gitQuery = v.strictObject(common)
const checked = { ...common, version, confirmed: v.literal(true) }
export const gitRequest = v.variant('action', [
  v.strictObject({ ...checked, action: v.literal('commit'), message: v.pipe(text, v.trim(), v.nonEmpty()) }),
  v.strictObject({ ...checked, action: v.literal('push') }),
  v.strictObject({ ...checked, action: v.literal('create'), title, body: text }),
  v.strictObject({ ...checked, action: v.literal('feedback') })
])
const compared = v.strictObject({ entry: name, added: v.nullable(numberOrZero()), removed: v.nullable(numberOrZero()) })
function numberOrZero() {
  return v.pipe(v.number(), v.safeInteger(), v.minValue(0))
}
export const gitStatus = v.strictObject({
  cwd,
  branch: branchName,
  head: hash,
  version,
  subject: text,
  staged: v.pipe(v.array(name), v.maxLength(500)),
  repository: v.nullable(v.pipe(v.string(), v.regex(/^[\w.-]+\/[\w.-]+$/))),
  bases: v.array(branchName),
  base,
  remoteBase: v.boolean(),
  comparison: v.nullable(v.strictObject({ ancestor: hash, files: v.array(compared), partial: v.boolean() }))
})
const note = v.strictObject({
  kind: v.picklist(['check', 'review', 'comment']),
  heading: text,
  body: text,
  checkState: v.optional(v.picklist(['failed', 'passed', 'pending']))
})
export const gitOutcome = v.variant('action', [
  v.strictObject({ action: v.literal('commit'), hash }),
  v.strictObject({ action: v.literal('push') }),
  v.strictObject({ action: v.literal('create'), number }),
  v.strictObject({ action: v.literal('feedback'), number, items: v.array(note), partial: v.boolean() })
])
export type GitPublishStatus = v.InferOutput<typeof gitStatus>
export type GitPublishRequest = v.InferOutput<typeof gitRequest>
export type GitPublishOutcome = v.InferOutput<typeof gitOutcome>
