/**
 * Der Schalter „Autopilot“ neben Feature-Zeile und Epic-Karte (workflow-board/62,
 * Q116) und „Fastlane“ im Menü des Features (workflows/87): Zustand und Schalten. Was der Schalter am Epic zeigt und wie
 * ein Hinweis den Grund nennt, steht in `workflow/mark-switch.ts`.
 * Scheitert das Schreiben, nennt ein Hinweis den Grund, und der Schalter zeigt
 * wieder den gespeicherten Stand.
 */
import type { Feature } from '../../../shared/workflow/model'
import { NOTICE_TTL, useNoticesStore } from '../stores/notices'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { markRefusalText, epicSwitchState, type MarkRefusal, type EpicSwitchState } from '../workflow/mark-switch'

function useReport() {
  const board = useWorkflowStateStore()
  const notices = useNoticesStore()
  const titleOf = (id: string): string => board.features.find((one) => one.id === id)?.title ?? id

  return async function report(done: Promise<{ ok: true } | ({ ok: false } & MarkRefusal)>): Promise<void> {
    const result = await done
    if (result.ok) return
    notices.show({ kind: 'window', tone: 'error', text: markRefusalText(result, titleOf), ttl: NOTICE_TTL.window })
  }
}

export function useFastlaneSwitch() {
  const board = useWorkflowStateStore()
  const report = useReport()
  return {
    isOn: (feature: Feature): boolean => board.fastlaneWork.isOn(feature),
    switchFeature: (feature: Feature, on: boolean): Promise<void> =>
      report(board.fastlaneWork.switchFeatures([feature.id], on))
  }
}

/** „Fastlane“ eines Features aus dem Stapel aufheben (workflows/90); `folder` ist sein Ordner im Projekt. */
export function useFeatureFastlaneOff() {
  const board = useWorkflowStateStore()
  const report = useReport()
  return (folder: string): Promise<void> =>
    report(board.fastlaneWork.switchFeatures([folder.split('/').at(-1) ?? folder], false))
}

export function useAutopilotSwitch() {
  const board = useWorkflowStateStore()
  const report = useReport()
  return {
    isOn: (feature: Feature): boolean => board.autopilotWork.isOn(feature),
    epicState: (epic: string): EpicSwitchState => epicSwitchState(board.autopilotWork.epicCount(epic)),
    switchFeature: (feature: Feature, on: boolean): Promise<void> =>
      report(board.autopilotWork.switchFeatures([feature.id], on)),
    switchEpic: (epic: string, on: boolean): Promise<void> => report(board.autopilotWork.switchEpic(epic, on))
  }
}
