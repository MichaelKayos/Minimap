/**
 * Der Stapel eines Rechners in der Ansicht „Autopiloten“ (workflows/90): die Zeilen und alles, was sich an ihnen ändern
 * lässt. Geschrieben wird nur im Ordner dieses Fensters; was sich ändert, kommt als neuer Stand zurück.
 */
import { computed, ref, shallowReactive, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { followValue } from '../../../shared/contract/follow-value'
import type { ClaimReason, ClaimRelease, ClaimStand } from '../../../shared/pull-request-claim'
import type { PrReason } from '../../../shared/pull-requests'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { requestClient } from '../pull-requests/client'
import { stackOf, type ForeignRow, type StackRow } from '../pull-requests/stack'
import { usePullRequestsStore } from './pull-requests'
import { useWorkflowRunsStore } from './workflow-runs'

/** Warum eine Änderung nicht ging: am Anspruch oder am Label. */
type StackProblem =
  | { readonly kind: 'claim'; readonly pull: number; readonly reason: ClaimReason | 'stale' }
  | { readonly kind: 'fastlane'; readonly pull: number; readonly reason: PrReason }

export const usePullRequestStackStore = defineStore('pull-request-stack', () => {
  const runs = useWorkflowRunsStore()
  const pages = usePullRequestsStore()
  const stands = shallowRef<readonly ClaimStand[]>([])
  const problem = ref<StackProblem>()
  /** Die Zeilen, an denen gerade etwas geschrieben wird. */
  const pending = shallowReactive(new Set<string>())
  const stack = computed(() => stackOf(runs.stack?.works ?? [], stands.value))
  /** Die Ansprüche dieses Ordners sind einmal gelesen. */
  const read = computed(() => stands.value.some(({ own, repository }) => own && repository !== undefined))

  const follow = followOnce(() => {
    const client = requestClient(api)
    return [
      followValue(client.onClaimsChanged, client.claims, (next) => (stands.value = next), {
        onError: () => (stands.value = [])
      })
    ]
  })

  async function write(key: string, change: () => Promise<StackProblem | undefined>): Promise<void> {
    if (pending.has(key)) return
    pending.add(key)
    problem.value = undefined
    try {
      problem.value = await change()
    } finally {
      pending.delete(key)
    }
  }

  /** Gibt genau den gezeigten Anspruch frei; sonst der Grund. */
  async function releaseClaim(target: ClaimRelease): Promise<ClaimReason | 'stale' | undefined> {
    const reply = await requestClient(api)
      .releaseClaim(target)
      .catch(() => ({ reason: 'unavailable' as const }))
    if ('reason' in reply) return reply.reason
    // Er ist weg; der neue Stand sagt dasselbe, vielleicht erst später.
    stands.value = stands.value.map((stand) => ({
      ...stand,
      claims: stand.claims.filter(({ number, tag }) => number !== target.number || tag !== target.tag)
    }))
    return undefined
  }

  const release = ({ key, repository }: StackRow | ForeignRow, { number, tag }: ForeignRow['claim']) =>
    write(key, async () => {
      if (!repository) return undefined
      const reason = await releaseClaim({ repository, number, tag })
      return reason && { kind: 'claim', pull: number, reason }
    })

  const setFastlane = ({ key, repository, pull }: StackRow, on: boolean) =>
    write(key, async () => {
      if (!repository || pull === undefined) return undefined
      const reply = await requestClient(api)
        .setFastlane({ repository, number: pull, on })
        .catch(() => ({ reason: 'unavailable' as const }))
      if ('reason' in reply) return { kind: 'fastlane', pull, reason: reply.reason }
      // Der gemerkte Stand ist neuer: Sonst scheiterte dort die nächste Änderung. Der Schalter wartet nicht darauf.
      if (pages.snapshot) void pages.load()
      return undefined
    })

  return { stack, read, problem, pending, follow, release, releaseClaim, setFastlane }
})
