import * as v from 'valibot'

const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const short = v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))
const description = v.pipe(v.string(), v.maxLength(65536))
const target = { repository: short, number }
const version = { ...target, login: short, head: short }

export const prDiscussionSchema = v.object({
  ...version,
  description,
  threads: v.array(v.object({ id: number, title: short }))
})

export const prRemoteSchema = v.union([
  v.object({ op: v.literal('pair'), ...target, head: short, base: short }),
  v.object({ op: v.literal('unpair'), ...target }),
  v.object({
    op: v.literal('comment'),
    ...version,
    body: v.pipe(v.string(), v.nonEmpty(), v.maxLength(10000)),
    reply: v.nullable(number)
  }),
  v.object({ op: v.picklist(['pull', 'push']), ...version, previous: description, local: description })
])
export type PrRemote = v.InferOutput<typeof prRemoteSchema>
