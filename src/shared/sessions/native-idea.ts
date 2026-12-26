/**
 * Eine Idee vom Handy (remote-control/20): ein nativer Chat in seinem eigenen Worktree, der Plan und Tickets schreibt.
 * Die Angabe steht am gespeicherten Chat; setzen kann sie nur der Start auf dem Rechner.
 */
import * as v from 'valibot'
import { slugOf } from '../git/new-worktree'

const ideaPull = v.strictObject({
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  repository: v.string(),
  isPublic: v.boolean()
})
/** Der Draft-PR einer Idee und das Repository, dem der Nutzer zustimmte (remote-control/22). */
export type IdeaPull = v.InferOutput<typeof ideaPull>

/** `area`: der Ordner unter `.scratch/`, in dem Plan und Tickets entstehen. */
export const nativeIdea = v.strictObject({
  area: v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9-]{0,79}$/)),
  pull: v.optional(ideaPull)
})
export type NativeIdea = v.InferOutput<typeof nativeIdea>

const AREA_CHARS = 40

/** Der Bereich aus der ersten Zeile der Idee; `mark` unterscheidet Ideen, die gleich beginnen. */
export function ideaArea(idea: string, mark: string): string {
  const slug = slugOf(idea.trim().split('\n', 1)[0]!).slice(0, AREA_CHARS).replace(/-+$/, '')
  return `${slug || 'idee'}-${mark}`
}
