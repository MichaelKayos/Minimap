import * as v from 'valibot'

const uuid = v.pipe(v.string(), v.uuid())
const device = v.strictObject({ id: uuid, name: v.string(), until: v.number(), control: v.boolean() })
export const remoteSettings = v.strictObject({
  enabled: v.boolean(),
  inspect: v.optional(v.boolean()),
  forget: v.optional(v.boolean()),
  invite: v.optional(v.boolean()),
  device: v.optional(uuid),
  control: v.optional(v.boolean())
})
export type RemoteSettings = v.InferOutput<typeof remoteSettings>
const remoteDetails = v.strictObject({
  devices: v.array(device),
  fingerprint: v.string(),
  custom: v.boolean(),
  firewall: v.picklist(['blocked', 'unknown', 'no-match']),
  checked: v.boolean()
})
export type RemoteDetails = v.InferOutput<typeof remoteDetails>
export const remoteInfo = v.strictObject({
  url: v.string(),
  code: v.string(),
  remembered: v.boolean(),
  details: v.optional(remoteDetails)
})
export type RemoteInfo = v.InferOutput<typeof remoteInfo>
const target = { id: uuid, sequence: v.pipe(v.number(), v.safeInteger(), v.minValue(0)) }
const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4000))
export const remoteCommand = v.strictObject({ ...target, prompt: text })
const request = { ...target, requestId: v.string(), actionId: v.string(), runId: v.string() }
export const remoteAction = v.variant('decision', [
  v.strictObject({ ...request, decision: v.picklist(['approve', 'deny']) }),
  v.strictObject({ ...request, decision: v.literal('reply'), text }),
  v.strictObject({
    ...target,
    decision: v.literal('key'),
    key: v.picklist(['up', 'down', 'left', 'right', 'enter', 'escape', 'tab', 'backspace', 'interrupt'])
  }),
  v.strictObject({
    ...target,
    decision: v.literal('type'),
    text: v.pipe(
      v.string(),
      v.nonEmpty(),
      v.maxLength(1000),
      v.check((value) => !/[\p{Cc}]/u.test(value))
    )
  })
])
export type RemoteAction = v.InferOutput<typeof remoteAction>
