<script setup lang="ts">
/**
 * Leiste unten statt des Commit-Felds während Merge oder Rebase
 * (git-integration/09, I9, I23): zeigt beim Merge die Nachricht des
 * Merge-Commits (lesend, weil `merge --continue` Git's vorbereitete Nachricht
 * übernimmt) und bietet „Abbrechen“, „Mit Claude lösen“ und „Fortsetzen“.
 */
import { computed } from 'vue'
import type { OpenOperation } from '../../../../shared/git/git-actions'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { useMessages } from '../../composables/use-i18n'
import {
  mergeCaption,
  unresolved,
  canContinueOperation,
  canSolveWithClaude,
  conflictPaths
} from '../../git-bar/conflict-rules'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import { useGitCommitStore } from '../../stores/git-commit'
import { useGitConflictsStore } from '../../stores/git-conflicts'

const props = defineProps<{ operation: OpenOperation; state: WorkingState }>()
const t = useMessages()
const commit = useGitCommitStore()
const conflicts = useGitConflictsStore()

const checkout = useGitCheckoutStore()
const listed = computed(() => conflictPaths(props.state.changes).length)
const openCount = computed(() => unresolved(listed.value, checkout.checkout?.conflicts))
const canClaude = computed(() => canSolveWithClaude(listed.value, conflicts.busy))
const canContinue = computed(() => canContinueOperation(openCount.value, conflicts.busy))
const mergeMessage = computed(() => mergeCaption(props.state))
const failureText = computed(() => {
  const now = conflicts.failure
  if (!now) return undefined
  return `${t.value.gitConflicts.dock.steps[now.step]}: ${t.value.gitActions.reasons[now.reason]}`
})
const stageFailureText = computed(() => {
  const now = commit.failure
  if (!now) return undefined
  return t.value.gitCommit.failure(t.value.gitCommit.steps[now.step], t.value.gitActions.reasons[now.reason])
})
</script>

<template>
  <div class="conflict-dock">
    <p
      v-if="operation === 'merge'"
      class="merge-message"
      role="note"
      :aria-label="t.gitConflicts.dock.mergeMessageLabel"
    >
      {{ mergeMessage }}
    </p>
    <div class="conflict-actions">
      <button
        type="button"
        class="button"
        data-action="abort"
        :disabled="conflicts.busy"
        @click="conflicts.abort(operation, openCount)"
      >
        {{ t.gitConflicts.dock.abort }}
      </button>
      <button
        type="button"
        class="button"
        data-action="claude"
        :disabled="!canClaude"
        @click="conflicts.solveWithClaude(operation, state)"
      >
        {{ t.gitConflicts.dock.solveWithClaude }}
      </button>
      <button
        type="button"
        class="button primary"
        data-action="continue"
        :disabled="!canContinue"
        @click="conflicts.continueOperation(operation, openCount)"
      >
        {{ t.gitConflicts.dock.continue }}
      </button>
    </div>
    <p v-if="failureText" class="conflict-failure git-failure" role="status" :title="conflicts.failure?.gitMessage">
      {{ failureText }}
    </p>
    <p v-if="stageFailureText" class="conflict-failure git-failure" role="alert" :title="commit.failure?.gitMessage">
      {{ stageFailureText }}
    </p>
  </div>
</template>

<style scoped>
/* Fest am unteren Rand der Leiste statt des Commit-Felds (I23). */
.conflict-dock {
  display: grid;
  flex-shrink: 0;
  gap: 6px;
  padding: 8px 12px 8px 16px;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
}

.merge-message {
  margin: 0;
  padding: 6px 8px;
  color: var(--muted);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  font-size: var(--text-s);
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.conflict-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.conflict-actions .button.primary {
  flex: 1;
}
</style>
