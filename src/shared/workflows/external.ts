import * as v from 'valibot'
import { isSafeRefName } from '../git/ref-name'
import { secretName } from './effects'
import type { WorkflowNode } from './model'

/** Eine kanonische HTTPS-Adresse ohne Zugangsdaten, Suchparameter, Fragment oder Portwechsel. */
export function workflowEndpoint(address: string) {
  try {
    const url = new URL(address)
    if (url.href !== address || url.protocol !== 'https:' || url.port || url.username || url.password) return undefined
    if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(url.hostname)) return undefined
    if (!/^\/[a-zA-Z0-9._~/-]*$/.test(url.pathname) || /[?#]/.test(address)) return undefined
    return url
  } catch {
    return undefined
  }
}

export const pullsEndpoint = /^https:\/\/api\.github\.com\/repos\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\/pulls$/
const endpoint = v.pipe(
  v.string(),
  v.maxLength(2048),
  v.check((s: string) => !!workflowEndpoint(s))
)
const branch = v.pipe(v.string(), v.maxLength(255), v.check(isSafeRefName))
const body = v.pipe(v.string(), v.maxLength(32768))
const common = {
  kind: v.literal('http'),
  target: endpoint,
  body,
  timeoutMs: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(120000)), 30000),
  compensates: v.optional(v.pipe(v.string(), v.nonEmpty()))
}
const actionSchema = v.variant('mode', [
  v.strictObject({ ...common, mode: v.literal('request'), method: v.picklist(['GET', 'POST', 'PUT']) }),
  v.strictObject({
    ...common,
    mode: v.literal('pull'),
    title: v.pipe(v.string(), v.nonEmpty(), v.maxLength(256)),
    head: branch,
    base: branch
  })
])

type Action = v.InferOutput<typeof actionSchema>
const credentials =
  /(?:bearer\s+\S+|basic\s+\S+|-----BEGIN [\w ]*PRIVATE KEY|\b(?:sk-[\w-]{16,}|gh[pousr]_\w{20,})|(?:password|passwd|authorization|(?:access[_-]?|refresh[_-]?)?token|secret|api[_-]?key|cookie)["']?\s*[:=])/i
function payload(action: Action) {
  if (action.mode === 'pull') {
    if (!pullsEndpoint.test(action.target) || action.head === action.base) return undefined
    const { title, head, base, body } = action
    return JSON.stringify({ title, head, base, body, draft: true })
  }
  if (action.method === 'GET') return !action.body ? '' : undefined
  const read = v.safeParse(v.pipe(v.string(), v.parseJson(), v.record(v.string(), v.unknown())), action.body)
  if (!read.success) return undefined
  try {
    return JSON.stringify(read.output)
  } catch {
    return undefined
  }
}

export const externalSchema = v.pipe(
  actionSchema,
  v.check((action) => {
    const data = payload(action)
    return data !== undefined && !credentials.test(data)
  })
)

/** Nur feste Nutzdaten. Der öffentliche Prüfstand enthält weder Header noch entschlüsselte Werte. */
export function externalRequest(node: WorkflowNode) {
  if (node.kind !== 'service') return undefined
  const read = v.safeParse(externalSchema, node.settings?.['action'])
  if (!read.success) return undefined
  const action = read.output
  const refs = v.safeParse(v.array(secretName), node.settings?.['secretRefs'] ?? [])
  if (!refs.success || refs.output.length !== (action.mode === 'pull' ? 1 : 0)) return undefined
  const data = payload(action)
  if (data === undefined) return undefined
  const { target, timeoutMs, mode, compensates } = action
  const method = action.mode === 'pull' ? ('POST' as const) : action.method
  return { target, method, body: data, timeoutMs, mode, compensates }
}
export type ExternalRequest = NonNullable<ReturnType<typeof externalRequest>>
