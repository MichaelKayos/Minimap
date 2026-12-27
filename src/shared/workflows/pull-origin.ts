/**
 * Der Pull Request, dessen Ereignis einen Lauf startete (workflows/74): Nummer und Branch, nach dem Merge dazu der
 * Zielbranch (workflows/77), sonst nichts von ihm.
 */
import * as v from 'valibot'
import { branchName } from '../git/checkout-ids'
import { pullRequestNumber } from '../pull-request-watch'

/**
 * In einem aufgerufenen Lauf nennt `owner` den ersten Lauf: Dem gehört der Worktree. `mergedInto` steht nur an einem
 * gemergten Pull Request: Der Lauf arbeitet dann in einem neuen Worktree von diesem Branch aus.
 */
export const pullOriginSchema = v.object({
  number: pullRequestNumber,
  branch: v.pipe(branchName, v.nonEmpty()),
  mergedInto: v.optional(v.pipe(branchName, v.nonEmpty())),
  owner: v.optional(v.pipe(v.string(), v.nonEmpty()))
})
export type PullOrigin = v.InferOutput<typeof pullOriginSchema>
