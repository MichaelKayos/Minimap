import * as v from 'valibot'
import type { PreviewAgent, PreviewTool } from '../../shared/sessions/native-preview'
import { CUSTOM_VIEWPORT_LIMITS } from '../../shared/browser'
import { MAX_SNAPSHOT_NAME } from '../../shared/studio/check-tab'

const route = v.pipe(v.string(), v.maxLength(2000), v.regex(/^\/(?!\/)[^?#\\\s]*$/))
const ref = v.pipe(v.string(), v.regex(/^\d{1,9}:\d{1,12}$/))
const text = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(500),
  v.check((value) => Array.from(value).every((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127)),
  v.check(
    (value) =>
      !/(?:\b(?:bearer\s+|github_pat_|gh[pousr]_|sk[-_]|xox[baprs]-)|\b(?:password|secret|token|key)\s*[:=])/i.test(
        value
      )
  )
)
function size(range: { min: number; max: number }) {
  return v.pipe(v.number(), v.safeInteger(), v.minValue(range.min), v.maxValue(range.max))
}
const empty = v.strictObject({})
const point = v.strictObject({ ref })
export const stepInput = v.variant('name', [
  v.strictObject({ name: v.literal('check_snapshot'), input: empty }),
  v.strictObject({ name: v.literal('check_capture'), input: empty }),
  v.strictObject({ name: v.literal('check_logs'), input: empty }),
  v.strictObject({ name: v.literal('check_open'), input: v.strictObject({ route }) }),
  v.strictObject({ name: v.literal('check_click'), input: point }),
  v.strictObject({ name: v.literal('check_inspect'), input: point }),
  v.strictObject({ name: v.literal('check_type'), input: v.strictObject({ ref, text }) }),
  v.strictObject({
    name: v.literal('check_scroll'),
    input: v.strictObject({ deltaY: size({ min: -1800, max: 1800 }) })
  }),
  v.strictObject({
    name: v.literal('check_viewport'),
    input: v.strictObject({ width: size(CUSTOM_VIEWPORT_LIMITS.width), height: size(CUSTOM_VIEWPORT_LIMITS.height) })
  }),
  v.strictObject({
    name: v.literal('check_expect'),
    input: v.variant('kind', [
      v.strictObject({ kind: v.literal('route'), route }),
      v.strictObject({
        kind: v.literal('visible'),
        name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_SNAPSHOT_NAME)),
        role: v.optional(v.pipe(v.string(), v.maxLength(64)))
      })
    ])
  })
])
export type Step = v.InferOutput<typeof stepInput>
type Definition = PreviewAgent['tools'][number]
const string = { type: 'string' }
const integer = { type: 'integer' }
const position = { ref: string }
function tool(
  name: PreviewTool,
  description: string,
  properties: Record<string, unknown> = {},
  required = Object.keys(properties)
): Definition {
  return { name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false } }
}
const read = [
  tool(
    'check_snapshot',
    'List visible page landmarks and named controls with short-lived refs. Refresh before using new refs.'
  ),
  tool('check_inspect', 'Read layout and accessibility of a control from the current snapshot.', position),
  tool(
    'check_expect',
    'Check the current route or a visible element by name and optional role.',
    { kind: { type: 'string', enum: ['route', 'visible'] }, route: string, name: string, role: string },
    ['kind']
  ),
  tool('check_capture', 'Capture the visible preview as PNG.'),
  tool(
    'check_logs',
    'Read recent preview console messages and local HTTP methods, paths and response statuses from this grant.'
  )
]
const test = [
  tool('check_open', 'Navigate to a local path beginning with / on this origin. No query or fragment.', {
    route: string
  }),
  tool('check_click', 'Click a control by ref from the current snapshot.', position),
  tool('check_type', 'Fill a plain text or search field with non-secret test text. No password, files or submission.', {
    ref: string,
    text: { ...string, maxLength: 500 }
  }),
  tool('check_scroll', 'Scroll vertically by a bounded number of CSS pixels.', {
    deltaY: { ...integer, minimum: -1800, maximum: 1800 }
  }),
  tool('check_viewport', 'Set preview viewport in CSS pixels.', {
    width: { ...integer, minimum: 320, maximum: 1920 },
    height: { ...integer, minimum: 320, maximum: 1440 }
  })
]
export function toolsFor(scope: PreviewAgent['scope']) {
  return scope === 'test' ? [...read, ...test] : [...read]
}
