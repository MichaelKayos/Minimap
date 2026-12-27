/** Die eine Rückfrage vor dem Freigeben eines Anspruchs (workflows/85, 90), in der Übersicht wie im Stapel. */
import type { PullClaim } from '../../../shared/pull-request-claim'
import { pullRequestClaimTexts } from '../../../shared/i18n/pull-request-claims'
import type { StackWork } from '../../../shared/workflows/autopilots/stack-view'
import { useDialogsStore } from '../stores/dialogs'
import { useWorkflowRunsStore } from '../stores/workflow-runs'
import { currentLanguage } from './use-i18n'

/** In diesen Zuständen schreibt ein Lauf noch am Branch oder tut es später wieder. */
const UNFINISHED: ReadonlySet<StackWork['state']> = new Set(['running', 'halted', 'needs-you'])

export function useClaimRelease() {
  const dialogs = useDialogsStore()
  const runs = useWorkflowRunsStore()

  /** `key`: `org/repo#12` wie im Stapel (`StackSubject`). */
  return function sure(key: string, { number, machine, own }: PullClaim): Promise<boolean> {
    const t = pullRequestClaimTexts[currentLanguage()]
    const unfinished = runs.stack?.works.some(
      (work) => work.key.toLowerCase() === key.toLowerCase() && UNFINISHED.has(work.state)
    )
    const free = unfinished ? t.unfinished : t.free
    return dialogs.confirm({
      title: t.question(number),
      body: own ? free : t.foreign(machine ?? t.unknown),
      action: t.release,
      preferCancel: true
    })
  }
}
