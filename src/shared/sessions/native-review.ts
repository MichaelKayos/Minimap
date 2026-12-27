import * as v from 'valibot'
import { filledEntry } from '../contract/values'
import { identifier, cwd } from './native-values'

export const nativeReview = v.strictObject({
  entry: filledEntry,
  cwd,
  source: v.nullable(v.pipe(v.string(), v.maxLength(131072))),
  version: v.nullable(identifier),
  state: v.picklist(['text', 'missing', 'binary', 'large', 'unavailable']),
  base: v.nullable(identifier),
  diff: v.nullable(v.pipe(v.string(), v.maxLength(524288))),
  patch: v.nullable(v.pipe(v.string(), v.maxLength(262144))),
  partial: v.boolean()
})
export type NativeReview = v.InferOutput<typeof nativeReview>

// Ein zusammenhängender Austauschblock zwischen gleichem Anfang und Ende, ohne Git-Zugriff.
export function comparedLines(before: string, after: string) {
  if (before === after) return ''
  const left = before.split('\n'),
    right = after.split('\n')
  let start = 0,
    tail = 0
  const length = Math.min(left.length, right.length)
  while (start < length && left[start] === right[start]) start++
  while (tail < length - start && left.at(-tail - 1) === right.at(-tail - 1)) tail++
  return [
    ...left.slice(0, start).map((text) => ' ' + text),
    ...left.slice(start, left.length - tail).map((text) => '-' + text),
    ...right.slice(start, right.length - tail).map((text) => '+' + text),
    ...right.slice(right.length - tail).map((text) => ' ' + text)
  ].join('\n')
}
