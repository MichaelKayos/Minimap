import { useGitBarStore } from './git-bar'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { GitAction, GitActionReason, GitActionOutcome } from '../../../shared/git/git-actions'
import { useGitSyncStore } from './git-sync'
import type { CommitReview, WorkingState } from '../../../shared/git/working-changes'
import { cleanMessage } from '../git-bar/commit-rules'
import { useGitActionsStore } from './git-actions'
import { useGitHistoryStore } from './git-history'
import { useGitWorkingStore } from './git-working'

/** Der Schritt, der scheiterte; das Feld nennt ihn mit dem Grund als Wort. */
type CommitStep = 'stage' | 'unstage' | 'commit' | 'amend' | 'push'

interface CommitFailure {
  step: CommitStep
  reason: GitActionReason
  /** Git's erste Zeile, nur zum Zeigen (Tooltip). */
  gitMessage?: string | undefined
}

/** Ein Klick bindet Commit und gegebenenfalls Push an den angezeigten Stand. */
export const useGitCommitStore = defineStore('git-commit', () => {
  const sync = useGitSyncStore()
  const actions = useGitActionsStore()
  const working = useGitWorkingStore()
  const history = useGitHistoryStore()

  /** Die Nachricht im Feld; sie bleibt, bis ein Commit oder Amend gelingt. */
  const message = ref('')
  const failure = shallowRef<CommitFailure>()
  const selecting = ref(false)
  const busy = computed(() => actions.running !== undefined || selecting.value)
  watch(
    () => actions.last,
    (last) => {
      if (!last?.result.ok || (last.action.kind !== 'push' && last.action.kind !== 'push-upstream')) return
      if (failure.value?.step === 'push' || failure.value?.reason === 'changed-commit') failure.value = undefined
    }
  )

  /** Führt die Aktion aus, liest danach neu und merkt ein Scheitern; `true`, wenn sie gelang. */
  async function step(name: CommitStep, action: GitAction): Promise<boolean> {
    failure.value = undefined
    const result = await actions.run(action)
    void working.load()
    if (result.ok) return true
    failure.value = { step: name, reason: result.reason, gitMessage: result.gitMessage }
    return false
  }

  /** ＋ an einer Datei oder „Alle vormerken“: ganze Dateien (`git add`). */
  async function stage(paths: string[]): Promise<boolean> {
    return paths.length > 0 && step('stage', { kind: 'stage', paths })
  }

  /** − an einer Datei oder „Alle zurücknehmen“ (`git restore --staged`). */
  async function unstage(paths: string[]): Promise<boolean> {
    return paths.length > 0 && step('unstage', { kind: 'unstage', paths })
  }

  function showChanged(hash: string) {
    const bar = useGitBarStore()
    if (bar.collapsed.includes('history')) bar.toggleSection('history')
    if (history.selected?.hash !== hash) void history.toggleCommit(hash)
  }
  function finish(result: GitActionOutcome, original: string, step: CommitStep, publish: boolean) {
    if (publish) sync.reloadAfterSync()
    else {
      void working.load()
      void history.load()
    }
    if ((result.ok || result.commitKept) && original === message.value) message.value = ''
    if (!result.ok && result.changed) showChanged(result.changed)
    if (!result.ok && (result.reason !== 'cancelled' || result.commitKept)) {
      failure.value = {
        step: result.commitKept && publish ? 'push' : step,
        reason: result.reason,
        gitMessage: result.gitMessage
      }
    }
    return result.ok
  }

  async function commit(
    review: CommitReview | undefined,
    options?: { amend?: boolean; publish?: { remote?: string } }
  ): Promise<boolean> {
    const original = message.value
    const text = cleanMessage(original)
    if (!review || (!text && !options?.amend) || busy.value) return false
    failure.value = undefined
    sync.clearFailure()
    if (options?.amend) {
      const result = await actions.run({ kind: 'amend', review, ...(text && { message: text }) })
      return finish(result, original, 'amend', false)
    }
    if (!text) return false
    const result = await actions.run({
      kind: 'commit',
      manual: true,
      review,
      message: text,
      ...(options?.publish && { publish: options.publish })
    })
    return finish(result, original, 'commit', !!options?.publish)
  }

  async function commitAndPush(state: WorkingState) {
    if (!state.review || busy.value) return false
    const original = message.value
    if (state.review.push?.choices) {
      selecting.value = true
      const chosen = await sync.selectTarget(state.review).finally(() => {
        selecting.value = false
      })
      if (!chosen || original !== message.value) return false
      return commit(chosen, { publish: {} })
    }
    if (state.upstream) return commit(state.review, { publish: {} })
    selecting.value = true
    const chosen = await sync.firstPush(state.review.branch, state.review).finally(() => {
      selecting.value = false
    })
    if (!chosen || original !== message.value) return false
    return commit(chosen.source, { publish: { remote: chosen.remote } })
  }

  return { message, failure, busy, stage, unstage, commit, commitAndPush }
})
