/**
 * Der Vorschlag eines Agenten im Dialog (workflows/78). Der Dialog behält die Fassung, mit der er öffnete: Ändert der
 * Agent sie oder zieht sie zurück, sagt `outdated` es, und niemand schaltet still etwas anderes ein, als er sieht.
 */
import { computed, type Ref } from 'vue'
import type { AutopilotProposal } from '../../../shared/workflows/autopilots/proposal'
import { useWorkflowAutopilotsStore } from '../stores/workflow-autopilots'
import type { SetupProblem } from '../workflows/autopilots/setup'

/** `made` ist die Kennung des Autopiloten, sobald aus dem Vorschlag einer wurde; dann zählt der Vorschlag nicht mehr. */
export function useAutopilotProposal(
  proposal: AutopilotProposal | undefined,
  made: Readonly<Ref<string | undefined>>,
  problem: Ref<SetupProblem | undefined>
) {
  const store = useWorkflowAutopilotsStore()
  const open = computed(() => (made.value ? undefined : proposal))
  const outdated = computed(() => {
    if (!open.value) return undefined
    const current = store.proposals.find(({ id }) => id === proposal?.id)
    if (!current) return 'gone' as const
    return current.revision === proposal?.revision ? undefined : ('changed' as const)
  })

  /** Eingerichtet: Der Vorschlag ist erledigt. Eine neuere Fassung bleibt in der Liste stehen. */
  async function settle(): Promise<void> {
    if (proposal && made.value) await store.discard(proposal)
  }

  async function discard(): Promise<boolean> {
    if (!proposal) return false
    problem.value = undefined
    const reason = await store.discard(proposal)
    if (reason === undefined || reason === 'missing') return true
    problem.value = { kind: 'run', reason }
    return false
  }

  return { open, outdated, settle, discard }
}
