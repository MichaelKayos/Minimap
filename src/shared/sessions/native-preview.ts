import * as v from 'valibot'
import { bytes } from '../contract/values'
import { identifier, nativeSessionId } from './native-values'
import { tabIdSchema } from '../browser'

const scriptId = v.pipe(v.string(), v.regex(/^(?:dev|start|serve|preview|storybook)(?::[a-zA-Z0-9_-]+)*$/))
const script = v.strictObject({
  id: scriptId,
  command: v.pipe(v.string(), v.nonEmpty(), v.maxLength(2048)),
  version: identifier
})
const scope = v.picklist(['observe', 'test'])
const previewTool = v.picklist([
  'check_snapshot',
  'check_inspect',
  'check_expect',
  'check_capture',
  'check_logs',
  'check_open',
  'check_click',
  'check_type',
  'check_scroll',
  'check_viewport'
])
const tool = v.strictObject({
  name: previewTool,
  description: v.string(),
  inputSchema: v.record(v.string(), v.unknown())
})
const record = v.strictObject({
  name: previewTool,
  at: v.number(),
  route: v.string(),
  state: v.picklist(['completed', 'passed', 'failed']),
  detail: v.string()
})
const agent = v.strictObject({
  viewport: v.optional(v.strictObject({ width: v.number(), height: v.number(), revision: v.number() })),
  grantId: identifier,
  tabId: tabIdSchema,
  scope,
  expiresAt: v.number(),
  tools: v.array(tool),
  running: v.optional(previewTool),
  history: v.array(record)
})
const step = v.union([
  v.strictObject({ ok: v.literal(true), result: v.unknown() }),
  v.strictObject({ reason: v.string() })
])
export type PreviewAgent = v.InferOutput<typeof agent>
export type PreviewTool = v.InferOutput<typeof previewTool>
export const previewRequest = v.strictObject({
  sessionId: nativeSessionId,
  action: v.variant('kind', [
    v.strictObject({ kind: v.literal('status') }),
    v.strictObject({ kind: v.literal('poll') }),
    v.strictObject({
      kind: v.literal('grant'),
      tabId: tabIdSchema,
      epoch: v.pipe(v.number(), v.safeInteger()),
      scope,
      confirmed: v.literal(true)
    }),
    v.strictObject({ kind: v.literal('revoke') }),
    v.strictObject({ kind: v.literal('step'), grantId: identifier, name: identifier, input: v.unknown() }),
    v.strictObject({ kind: v.literal('start'), script, confirmed: v.literal(true) }),
    v.strictObject({ kind: v.literal('stop') }),
    v.strictObject({ kind: v.literal('allow'), origin: v.pipe(v.string(), v.maxLength(2048)) }),
    v.strictObject({ kind: v.literal('release') }),
    v.strictObject({
      kind: v.literal('capture'),
      tabId: tabIdSchema,
      captureId: identifier,
      epoch: v.pipe(v.number(), v.safeInteger())
    })
  ])
})
export const previewState = v.strictObject({
  agent: v.optional(agent),
  step: v.optional(step),
  scripts: v.array(script),
  cwd: v.string(),
  server: v.picklist(['starting', 'running', 'stopped', 'failed']),
  output: v.string(),
  console: v.string(),
  origin: v.optional(v.string()),
  image: v.optional(bytes)
})
export type PreviewRequest = v.InferOutput<typeof previewRequest>
export type PreviewState = v.InferOutput<typeof previewState>
export type DevScript = v.InferOutput<typeof script>
export const validScript = (value: unknown): value is DevScript => v.is(script, value)
