/** Worauf Angehaltenes wartet, in Worten (workflows/90): für die Autopiloten, den Laufmonitor, die Tickets und den Stapel. */
import { computed } from 'vue'
import { pullRequestClaimTexts } from '../../../shared/i18n/pull-request-claims'
import type { StackSubject } from '../../../shared/workflows/autopilots/stack-view'
import { useWorkflowRunsStore } from '../stores/workflow-runs'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { texts } from '../workflows/autopilots/texts'
import { currentLanguage } from './use-i18n'

/** Der Name eines Features aus seinem Ordner; sein Titel, sobald das Board ihn kennt. */
export function useFeatureName() {
  const board = useWorkflowStateStore()
  return ({ feature = '', own }: Pick<StackSubject, 'feature' | 'own'>) => {
    const id = feature.split('/').at(-1) ?? ''
    return (own && board.snapshot?.features.find((one) => one.id === id)?.title) || id
  }
}

/** Worauf Angehaltenes wartet (workflows/90): „bis PR 352 fertig ist“; in einem anderen Ordner mit seinem Namen. */
export function useLaneUntil() {
  const runs = useWorkflowRunsStore()
  const nameOf = useFeatureName()
  return computed(() => {
    const lane = runs.stack?.lane
    if (!lane) return undefined
    const what = lane.pull === undefined ? nameOf(lane) : pullRequestClaimTexts[currentLanguage()].pull(lane.pull)
    return texts().until(lane.own ? what : `${what} (${lane.folder})`)
  })
}
