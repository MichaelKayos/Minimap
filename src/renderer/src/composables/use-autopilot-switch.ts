/**
 * Der Schalter „Autopilot“ neben Feature-Zeile und Epic-Karte (workflow-board/62,
 * Q116): sein Zustand und das Schalten. Was der Schalter am Epic zeigt und wie
 * ein Hinweis den Grund nennt, steht in `workflow/autopilot-switch.ts`.
 * Scheitert das Schreiben, nennt ein Hinweis den Grund, und der Schalter zeigt
 * wieder den gespeicherten Stand.
 */
import type { Feature } from '../../../shared/workflow/model'
import { NOTICE_TTL, useNoticesStore } from '../stores/notices'
import { useWorkflowStateStore } from '../stores/workflow-state'
import {
  autopilotRefusalText,
  epicSwitchState,
  type AutopilotRefusal,
  type EpicSwitchState
} from '../workflow/autopilot-switch'

export function useAutopilotSwitch() {
  const board = useWorkflowStateStore()
  const notices = useNoticesStore()
  const titleOf = (id: string): string => board.features.find((one) => one.id === id)?.title ?? id

  async function report(done: Promise<{ ok: true } | ({ ok: false } & AutopilotRefusal)>): Promise<void> {
    const result = await done
    if (result.ok) return
    notices.show({ kind: 'window', tone: 'error', text: autopilotRefusalText(result, titleOf), ttl: NOTICE_TTL.window })
  }

  return {
    isOn: (feature: Feature): boolean => board.autopilotWork.isOn(feature),
    epicState: (epic: string): EpicSwitchState => epicSwitchState(board.autopilotWork.epicCount(epic)),
    switchFeature: (feature: Feature, on: boolean): Promise<void> =>
      report(board.autopilotWork.switchFeatures([feature.id], on)),
    switchEpic: (epic: string, on: boolean): Promise<void> => report(board.autopilotWork.switchEpic(epic, on))
  }
}
