import * as v from 'valibot'
import {
  effectiveOptions,
  prOptionsSchema,
  prDefaults,
  type PrOptionReply,
  type PrOptionRequest
} from '../../shared/autopilot/pr-options'
import type { PullRequestProfile } from '../ports/pull-request-profile'

const policySchema = v.object({
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  project: prOptionsSchema,
  explicit: v.optional(v.boolean()),
  contexts: v.record(v.string(), prOptionsSchema),
  requests: v.record(v.string(), prOptionsSchema)
})
type Policy = v.InferOutput<typeof policySchema>
function decode(value: unknown) {
  if (value === undefined) return { revision: 0, project: prDefaults, contexts: {}, requests: {} }
  const parsed = v.safeParse(policySchema, value)
  return parsed.success ? parsed.output : undefined
}
function snapshot(data: Policy, id: string, contextId: string | null): PrOptionReply {
  return {
    value: {
      revision: data.revision,
      contextId,
      project: data.project,
      context: contextId ? (data.contexts['context:' + contextId] ?? null) : null,
      pr: data.requests['pr:' + id] ?? null
    }
  }
}
export function readOptions(
  profile: PullRequestProfile,
  project: string,
  id: string,
  contextId: string | null
): PrOptionReply {
  const loaded = profile.options.read()
  const value = 'value' in loaded ? decode(loaded.value?.[project]) : undefined
  return value ? snapshot(value, id, contextId) : { reason: 'unavailable' }
}
/** Eine Vormerkung erlaubt den automatischen Start, sofern keine ausdrücklich gesetzte Betriebsart widerspricht. */
export function automaticLimit(profile: PullRequestProfile, project: string, id: string, contextId: string | null) {
  const loaded = profile.options.read()
  if ('reason' in loaded) return 0
  const data = decode(loaded.value?.[project])
  if (!data) return 0
  const reply = snapshot(data, id, contextId)
  if ('reason' in reply) return 0
  const policy = effectiveOptions(reply.value)
  const explicit = reply.value.pr || reply.value.context || (data.explicit ?? data.project.mode !== prDefaults.mode)
  if (explicit && policy.mode !== 'automatic') return 0
  return policy.parallel
}

function change(data: Policy, action: PrOptionRequest) {
  const { scope, options, contextId, id } = action
  if (scope === 'project') {
    data.project = options ?? prDefaults
    data.explicit = !!options
  } else {
    const values = scope === 'context' ? data.contexts : data.requests
    const key = scope === 'context' ? 'context:' + contextId : 'pr:' + id
    if (options) values[key] = options
    else delete values[key]
  }
  data.revision++
}
export function writeOptions(profile: PullRequestProfile, project: string, action: PrOptionRequest): PrOptionReply {
  if (action.scope === 'context' && !action.contextId) return { reason: 'unavailable' }
  let result: PrOptionReply = { reason: 'unavailable' }
  const saved = profile.options.change((raw) => {
    const all = v.safeParse(v.record(v.string(), v.unknown()), raw ?? {})
    if (!all.success) return
    const current = decode(all.output[project])
    if (!current) return
    if (current.revision !== action.revision) {
      result = { reason: 'stale' }
      return
    }
    change(current, action)
    result = snapshot(current, action.id, action.contextId)
    return { ...all.output, [project]: current }
  })
  return saved === 'saved' || saved === 'unchanged' ? result : { reason: 'unavailable' }
}
