/**
 * Der Anspruch eines Rechners auf einen übergebenen Pull Request (ADR 0062): dieselbe Referenz wie bei den anderen
 * Autopiloten (ADR 0052, `claims.ts`), denn GitHub legt sie je Nummer nur einmal an. Ihrer zeigt auf ein Tag, unserer auf
 * einen Commit; wer den Inhalt des anderen nicht lesen kann, hält ihn für fremd.
 */
import * as v from 'valibot'
import type { GitHubCall } from './command'
import { api } from './pr-remote'

const refs = v.array(v.object({ ref: v.string(), object: v.object({ sha: v.string(), type: v.optional(v.string()) }) }))

export const claimRef = (number: number): string => `refs/minimap/claims/pr-${number}`

/** Worauf der Anspruch zeigt, `null` ohne einen, `undefined` ohne Antwort. `foreign`: der eines anderen Autopiloten. */
export async function claimOf(
  gh: GitHubCall,
  repository: string,
  number: number
): Promise<{ sha: string; foreign: boolean } | null | undefined> {
  const name = claimRef(number)
  const read = v.safeParse(refs, await api(gh, `repos/${repository}/git/matching-${name}`))
  if (!read.success) return undefined
  const object = read.output.find(({ ref }) => ref === name)?.object
  return object ? { sha: object.sha, foreign: object.type === 'tag' } : null
}
