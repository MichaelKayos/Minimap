import * as v from 'valibot'

const path = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))
export const reviewScope = v.object({ ticket: path, worktree: path })
export const patchStamp = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const version = v.object({ path, source: v.picklist(['committed', 'open']), stamp: patchStamp })
export const fileReview = v.object({
  accepted: v.pipe(v.array(version), v.maxLength(10000)),
  position: v.nullable(
    v.object({
      ...version.entries,
      scroll: v.pipe(v.number(), v.minValue(0), v.maxValue(100000000)),
      fileMode: v.boolean(),
      query: v.pipe(v.string(), v.maxLength(500)),
      filter: v.picklist(['all', 'open', 'changed']),
      group: v.picklist(['file', 'criterion'])
    })
  )
})
export type FileReview = v.InferOutput<typeof fileReview>
export type ReviewPosition = NonNullable<FileReview['position']>
