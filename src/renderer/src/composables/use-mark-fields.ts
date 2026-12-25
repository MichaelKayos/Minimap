/**
 * Die Haken „Autopilot“ und „Fastlane“ in „Feature bearbeiten“ (always-on-agents/20, workflows/87). Jeder beginnt mit dem
 * Wert, den sein Schalter zeigt (auch einem, der gerade geschrieben wird), und zählt nur als Änderung, wenn er davon
 * abweicht: Ein Stand, der nach dem Öffnen kommt, schreibt so keinen alten Wert zurück.
 */
import { computed, reactive } from 'vue'
import { FEATURE_MARKS } from '../../../shared/workflow/model'
import type { FeatureMarkChanges } from '../../../shared/workflow/write-plan'
import { useWorkflowStateStore } from '../stores/workflow-state'

export function useMarkFields() {
  const board = useWorkflowStateStore()
  const { feature } = board
  const atOpen = {
    autopilot: !!feature && board.autopilotWork.isOn(feature),
    fastlane: !!feature && board.fastlaneWork.isOn(feature)
  }
  const values = reactive({ ...atOpen })
  /** Nur die geänderten, mit ihrem neuen Wert. */
  const changes = computed((): FeatureMarkChanges =>
    Object.fromEntries(
      FEATURE_MARKS.filter((mark) => values[mark] !== atOpen[mark]).map((mark) => [mark, values[mark]])
    )
  )
  return { values, changes, changed: computed(() => Object.keys(changes.value).length > 0) }
}
