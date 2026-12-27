import * as v from 'valibot'
import { isFullHash } from '../git/history'
import type { WorktreeDetails } from '../git/worktree-details'
import type { Criterion } from './model'

/** Unabhängige Messung der Prüfung. Nur bei bekanntem Abhängigkeitsumfang
 * darf der Prüfer complete setzen. required stammt aus diesem Umfang, inputs
 * aus der Messung. requirement bindet den Punkt samt Erwartung und Prüfplan.
 * Alle Fingerabdrücke sind SHA-256. Angaben aus Markdown genügen dafür nie. */
interface Measurement {
  commit: string
  complete: boolean
  requirement: string | null
  environment: string | null
  required: readonly string[]
  inputs: readonly { id: string; hash: string | null }[]
}

/** Bindung an genau diese Lesung. Bei offenen Änderungen reicht HEAD allein
 * nicht aus. Nach einer Aktualisierung muss die Prüfung neu vergleichen. */
export interface EvidenceBasis {
  criterion: Criterion
  tree: Pick<WorktreeDetails, 'head' | 'uncommitted'>
  original: Measurement | null
  current: Measurement | null
}

const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const id = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.check((value) => value.trim() === value)
)
const measurement = v.object({
  commit: v.pipe(v.string(), v.check(isFullHash)),
  complete: v.boolean(),
  requirement: digest,
  environment: digest,
  required: v.array(id),
  inputs: v.array(v.object({ id, hash: digest }))
})
export const basisPair = v.object({ original: measurement, current: measurement })
export type BasisPair = v.InferOutput<typeof basisPair>

/** Auch zwei identisch lückenhafte Messungen sind kein Nachweis. */
function fingerprints(value: Measurement | null) {
  const parsed = v.safeParse(measurement, value)
  if (!parsed.success) return { reason: 'missing' } as const
  const { required, inputs, complete } = parsed.output
  const hashes = new Map(inputs.map((input) => [input.id, input.hash]))
  if (!complete || !required.length || new Set(required).size !== required.length)
    return { reason: 'incomplete' } as const
  if (hashes.size !== inputs.length || hashes.size !== required.length || !required.every((key) => hashes.has(key)))
    return { reason: 'incomplete' } as const
  return { ...parsed.output, hashes }
}

type Fingerprints = v.InferOutput<typeof measurement> & { hashes: Map<string, string> }

function sameInputs(before: Fingerprints, after: Fingerprints): boolean {
  if (before.environment !== after.environment || before.requirement !== after.requirement) return false
  if (before.hashes.size !== after.hashes.size) return false
  for (const [key, hash] of before.hashes) {
    if (after.hashes.get(key) !== hash) return false
  }
  return true
}

export function compareBasis(
  basis: EvidenceBasis | undefined,
  criterion: Criterion,
  tree: EvidenceBasis['tree'] | null,
  commit: string | null | undefined
): 'missing' | 'incomplete' | 'changed' | 'mismatch' | 'unchanged' {
  if (!basis || !tree?.head || !tree.uncommitted) return 'missing'
  if (basis.criterion !== criterion || basis.tree !== tree) return 'mismatch'
  const before = fingerprints(basis.original)
  if ('reason' in before) return before.reason
  const after = fingerprints(basis.current)
  if ('reason' in after) return after.reason
  if (before.commit !== commit?.toLowerCase() || after.commit !== tree.head) return 'mismatch'
  return sameInputs(before, after) ? 'unchanged' : 'changed'
}
