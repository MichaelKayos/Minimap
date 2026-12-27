import { remoteName } from './administration'
import * as v from 'valibot'
import { isRelativeInside } from '../path-containment'
import { FULL_HASH } from './history'
import { isSafeRefName } from './ref-name'

const text = v.pipe(
  v.string(),
  v.maxLength(4096),
  v.check((value) => !value.includes('\0'))
)
const file = v.pipe(
  text,
  v.nonEmpty(),
  v.check(isRelativeInside),
  v.check((value) => !value.split(/[\\/]/).some((part) => /^\.git[. ]*$/i.test(part)))
)
const date = v.union([v.literal(''), v.pipe(v.string(), v.isoDate())])
const hash = v.pipe(v.string(), v.regex(FULL_HASH))
/** Keine freien Revisionsausdrücke oder Git-Schalter zulassen. */
export function revisionAllowed(value: string): boolean {
  return (
    value === 'HEAD' ||
    /^[0-9a-f]{7,64}$/.test(value) ||
    (/^refs\/(heads|tags|remotes)\//.test(value) && isSafeRefName(value))
  )
}
const revision = v.pipe(text, v.check(revisionAllowed))
export const historyScope = v.object({
  skip: v.exactOptional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(2147483647))),
  ref: v.union([v.literal('all'), revision]),
  author: text,
  subject: text,
  path: v.union([v.literal(''), file]),
  since: date,
  until: date,
  firstParent: v.boolean()
})
export type HistoryScope = v.InferOutput<typeof historyScope>
export const repositoryScope = (): HistoryScope => ({
  ref: 'all',
  author: '',
  subject: '',
  path: '',
  since: '',
  until: '',
  firstParent: false
})

export const comparison = v.object({ base: revision, tip: revision, path: v.exactOptional(file) })
export type Comparison = v.InferOutput<typeof comparison>
export const inspection = v.variant('kind', [
  v.object({ kind: v.literal('reflog') }),
  v.object({ kind: v.literal('address'), remote: remoteName }),
  v.object({ kind: v.literal('tagObject'), name: v.pipe(text, v.check(isSafeRefName)) }),
  v.object({ kind: v.literal('published'), hash }),
  v.object({ kind: v.literal('refs') }),
  v.object({ kind: v.literal('ignored') }),
  v.object({ kind: v.literal('tree'), hash }),
  v.object({ kind: v.literal('file'), hash, path: file }),
  v.object({ kind: v.literal('blame'), hash, path: file }),
  v.object({ kind: v.literal('index'), path: file, stage: v.exactOptional(v.picklist([1, 2, 3])) }),
  v.object({ kind: v.literal('working'), path: file }),
  v.object({ kind: v.literal('unmerged'), path: file }),
  v.object({ kind: v.literal('mergeBase'), base: revision, tip: revision })
])
export type Inspection = v.InferOutput<typeof inspection>
