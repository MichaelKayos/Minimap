import * as v from 'valibot'
import { identifier, nativeSessionId } from './native-values'
import { inventoryName, location } from './native-inventory'

const token = v.pipe(v.string(), v.uuid())
const target = v.strictObject({
  name: inventoryName,
  source: v.picklist(['project', 'user', 'managed', 'agents']),
  location,
  version: identifier,
  model: identifier
})
const json = v.pipe(v.string(), v.nonEmpty(), v.maxLength(8192))
const common = { sessionId: nativeSessionId }
export const extensionRequest = v.variant('action', [
  v.strictObject({ ...common, action: v.literal('inspect'), target }),
  v.strictObject({ ...common, action: v.literal('list'), token, confirmed: v.literal(true) }),
  v.strictObject({ ...common, action: v.literal('review'), token, tool: inventoryName, json }),
  v.strictObject({ ...common, action: v.literal('call'), token, confirmed: v.literal(true) }),
  v.strictObject({ ...common, action: v.literal('cancel') })
])
const reason = v.picklist([
  'busy',
  'denied',
  'unavailable',
  'unsupported',
  'changed',
  'invalid',
  'failed',
  'timeout',
  'canceled',
  'unconfirmed',
  'invalid-result'
])
const tool = v.strictObject({
  name: inventoryName,
  description: v.pipe(v.string(), v.maxLength(500)),
  input: v.pipe(v.string(), v.maxLength(4096))
})
const command = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))
const info = { command, folder: command, transport: v.picklist(['stdio', 'http']) }
export const extensionResponse = v.union([
  v.strictObject({ reason }),
  v.strictObject({ kind: v.literal('setup'), token, ...info }),
  v.strictObject({
    kind: v.literal('catalog'),
    token,
    tools: v.pipe(v.array(tool), v.maxLength(64)),
    partial: v.boolean(),
    ...info
  }),
  v.strictObject({ kind: v.literal('confirmation'), token, tool: inventoryName, json, ...info }),
  v.strictObject({
    kind: v.literal('output'),
    tool: inventoryName,
    text: v.pipe(v.string(), v.maxLength(16000)),
    failed: v.boolean(),
    partial: v.boolean()
  })
])
export type ExtensionReason = v.InferOutput<typeof reason>
export type ExtensionRequest = v.InferOutput<typeof extensionRequest>
export type ExtensionTarget = v.InferOutput<typeof target>
export type ExtensionResponse = v.InferOutput<typeof extensionResponse>
export type ExtensionTool = v.InferOutput<typeof tool>
