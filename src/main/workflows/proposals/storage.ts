/**
 * Die Ablage der offenen Vorschläge (workflows/78), in den App-Daten und nicht unter `.minimap/workflows/`: Im Projekt
 * stünde ein Vorschlag in Git und bei jedem im Team, zählte in der Bibliothek als Entwurf und ließe sich mit dem Namen
 * eines beliebigen Agenten von Hand hineinschreiben. So bleibt das Projekt unberührt, bis ein Mensch einschaltet.
 *
 * Eine Zeile, die sich nicht mehr lesen lässt (etwa ein Ereignis, das es nicht mehr gibt), fehlt, statt die Datei
 * ungültig zu machen.
 */
import * as v from 'valibot'
import { holderKeySchema } from '../../../shared/agent-api/caller'
import { absolutePathSchema, type AbsolutePath } from '../../../shared/brands'
import type { DiscardReason } from '../../../shared/contract/autopilot-proposals'
import type { Refused } from '../../../shared/file-problem'
import { sameFolder, type PathPlatform } from '../../../shared/path-containment'
import { MOST_PROPOSALS } from '../../../shared/workflows/autopilots/limits'
import { proposalSchema } from '../../../shared/workflows/autopilots/proposal'
import type { WorkflowProfile } from '../../ports/workflow-profile'

const stored = v.strictObject({
  ...proposalSchema.entries,
  environment: absolutePathSchema,
  /** Der Halter (`holderKey`), der ihn ändern und zurückziehen darf. */
  holder: holderKeySchema
})
export type StoredProposal = v.InferOutput<typeof stored>
type Draft = Omit<StoredProposal, 'id' | 'revision'>

const parsed = (entries: readonly unknown[]): StoredProposal[] =>
  entries.flatMap((entry) => {
    const read = v.safeParse(stored, entry)
    return read.success ? [read.output] : []
  })

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function createProposalStorage(data: Pick<WorkflowProfile, 'proposals'>, platform: PathPlatform) {
  /** Alle Umgebungen; `undefined`, wenn die Ablage nicht lesbar ist. */
  function read(): StoredProposal[] | undefined {
    const result = data.proposals.read()
    return 'reason' in result ? undefined : parsed(result.value?.entries ?? [])
  }

  /** Liest, prüft und schreibt in einem Zug; `decide` gibt den nächsten Bestand oder den Grund. */
  function change<R extends string>(
    decide: (all: StoredProposal[]) => StoredProposal[] | Refused<R>
  ): Refused<R | 'unavailable'> | undefined {
    let refused: Refused<R> | undefined
    const saved = data.proposals.change((current) => {
      const next = decide(parsed(current?.entries ?? []))
      if (Array.isArray(next)) return { entries: next }
      refused = next
      return undefined
    })
    return refused ?? (saved === 'saved' ? undefined : { reason: 'unavailable' })
  }

  /** Legt an oder ersetzt mit `id` einen eigenen; Name und Zahl gelten für den Bestand im Augenblick des Schreibens. */
  function put(
    draft: Draft,
    id?: string
  ): StoredProposal | Refused<'not-found' | 'not-own' | 'name-taken' | 'too-many-proposals' | 'unavailable'> {
    let made: StoredProposal | undefined
    const refused = change<'not-found' | 'not-own' | 'name-taken' | 'too-many-proposals'>((all) => {
      const before = id === undefined ? undefined : all.find((entry) => entry.id === id)
      const denied = id === undefined ? undefined : ownership(before, draft)
      if (denied) return denied
      const others = all.filter(
        (entry) => entry !== before && sameFolder(entry.environment, draft.environment, platform)
      )
      if (others.some(({ name }) => sameName(name, draft.name))) return { reason: 'name-taken' }
      if (!before && others.length >= MOST_PROPOSALS) return { reason: 'too-many-proposals' }
      const next = {
        ...draft,
        id: before?.id ?? 'proposal-' + crypto.randomUUID(),
        revision: (before?.revision ?? 0) + 1
      }
      made = next
      return before ? all.map((entry) => (entry === before ? next : entry)) : [...all, next]
    })
    return refused ?? made ?? { reason: 'unavailable' }
  }

  function ownership(entry: StoredProposal | undefined, by: Pick<StoredProposal, 'environment' | 'holder'>) {
    if (!entry || !sameFolder(entry.environment, by.environment, platform)) return { reason: 'not-found' } as const
    return entry.holder === by.holder ? undefined : ({ reason: 'not-own' } as const)
  }

  return {
    read,
    put,
    /** Der Agent zieht seinen eigenen zurück. */
    withdraw: (id: string, by: Pick<StoredProposal, 'environment' | 'holder'>) =>
      change<'not-found' | 'not-own'>((all) => {
        const denied = ownership(
          all.find((entry) => entry.id === id),
          by
        )
        return denied ?? all.filter((entry) => entry.id !== id)
      }),
    /** Der Mensch verwirft genau die Fassung, die er sah, gleich von wem. */
    discard: (environment: AbsolutePath, { id, revision }: Pick<StoredProposal, 'id' | 'revision'>) =>
      change<Exclude<DiscardReason, 'unavailable'>>((all) => {
        const entry = all.find((one) => one.id === id && sameFolder(one.environment, environment, platform))
        if (!entry) return { reason: 'missing' }
        return entry.revision === revision ? all.filter((one) => one !== entry) : { reason: 'changed' }
      })
  }
}
