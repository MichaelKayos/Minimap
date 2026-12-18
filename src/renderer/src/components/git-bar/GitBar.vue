<script setup lang="ts">
/** Git-Inhalt der gemeinsamen rechten Seitenleiste. Der Rahmen steuert Größe und Schublade. */
import { computed, onBeforeUnmount, onMounted } from 'vue'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { useGitBarRefresh } from '../../composables/use-git-bar-refresh'
import { useMessages } from '../../composables/use-i18n'
import { gitDiffOf } from '../../frame/main-view'
import { branchOutcomeText } from '../../git-bar/branch-rules'
import { openConflictOperation } from '../../git-bar/conflict-rules'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitBranchesStore } from '../../stores/git-branches'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import { useGitConflictsStore } from '../../stores/git-conflicts'
import { useGitHistoryStore } from '../../stores/git-history'
import { useGitSyncStore } from '../../stores/git-sync'
import { useGitWorkingStore } from '../../stores/git-working'
import { useViewStore } from '../../stores/view'
import LoadingNotice from '../ui/LoadingNotice.vue'
import GitBarDialogs from './GitBarDialogs.vue'
import GitBarHeader from './GitBarHeader.vue'
import GitBranchMenu from './GitBranchMenu.vue'
import GitChanges from './GitChanges.vue'
import GitCommitField from './GitCommitField.vue'
import GitConflictDock from './GitConflictDock.vue'
import GitHistory from './GitHistory.vue'
import GitOutcomeBanner from './GitOutcomeBanner.vue'
import GitStashes from './GitStashes.vue'
import GitRunBar from './GitRunBar.vue'
import GitSyncActions from './GitSyncActions.vue'
import './git-bar-shared.css'

const t = useMessages()
const bar = useGitBarStore()
const branches = useGitBranchesStore()
const checkout = useGitCheckoutStore()
const conflicts = useGitConflictsStore()
const working = useGitWorkingStore()
const history = useGitHistoryStore()
const sync = useGitSyncStore()
const view = useViewStore()
useGitBarRefresh()

onMounted(() => {
  sync.setDivergedHandler(conflicts.handleDiverged)
})
onBeforeUnmount(() => {
  sync.setDivergedHandler(undefined)
  conflicts.clear()
})

const state = computed(() => (working.read.kind === 'read' ? working.read.state : undefined))
const openOperation = computed(() => openConflictOperation(checkout.checkout?.operation))
const reason = computed(() => (working.read.kind === 'failed' ? working.read.reason : undefined))
const branchOutcome = computed(() => {
  const now = branches.outcome
  return now ? { word: branchOutcomeText(now.reason), detail: now.gitMessage } : undefined
})
const historyError = computed(() =>
  history.read.kind === 'failed' ? t.value.gitBar.reasons[history.read.reason] : undefined
)
const historyMessage = computed(() =>
  state.value?.head === null ? t.value.gitBar.history.noCommits : historyError.value
)
const historyData = computed(() => (history.read.kind === 'read' ? history.read.history : undefined))
const showConflictDock = computed(() => !!state.value && !!openOperation.value)
const showCommitField = computed(() => !!state.value && !openOperation.value)
/** Der Diff im aktiven Feld: Seine Zeile ist hervorgehoben. */
const shownDiff = computed(() => gitDiffOf(view.panes.find(({ id }) => id === view.activePane)?.content)?.target)

const open = (target: GitDiffTarget): void => history.openDiff(target)
</script>

<template>
  <section id="environment-git-bar" class="git-bar" :aria-label="t.gitBar.label">
    <GitBarHeader :state="state" @close="bar.close()">
      <template v-if="state" #branch="{ label }">
        <GitBranchMenu :label="label" />
      </template>
      <template v-if="state" #actions>
        <GitSyncActions :state="state" />
      </template>
    </GitBarHeader>
    <GitRunBar v-if="state" />
    <GitOutcomeBanner
      v-if="branchOutcome"
      class="git-branch-outcome"
      role="alert"
      :word="branchOutcome.word"
      :detail="branchOutcome.detail"
      @dismiss="branches.clearOutcome()"
    />
    <p v-if="reason" class="git-empty" role="status">{{ t.gitBar.reasons[reason] }}</p>
    <LoadingNotice v-else-if="!state" class="git-loading" :label="t.gitBar.loading" />
    <div v-else class="git-scroll">
      <GitChanges :state="state" :shown-diff="shownDiff" @open="open" />
      <GitStashes :shown-diff="shownDiff" @open="open" />
      <GitHistory
        v-if="historyData"
        :history="historyData"
        :branch="state.branch"
        :upstream="state.upstream"
        :shown-diff="shownDiff"
        @open="open"
      />
      <p v-else-if="historyMessage" class="git-empty">{{ historyMessage }}</p>
    </div>
    <slot name="bottom">
      <GitConflictDock v-if="showConflictDock" :operation="openOperation!" :state="state!" />
      <GitCommitField v-else-if="showCommitField" :state="state!" />
    </slot>
    <GitBarDialogs :state="state" />
  </section>
</template>

<style scoped>
.git-bar {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.git-scroll {
  flex: 1;
  min-height: 0;
  padding-bottom: 16px;
  overflow: auto;
  scrollbar-gutter: stable;
}

.git-empty {
  margin: 0;
  padding: 24px 16px;
  color: var(--muted);
  font-size: var(--text-m);
  text-align: center;
}

.git-loading {
  padding: 16px;
  font-size: var(--text-m);
}

.git-branch-outcome {
  margin: 8px 8px 0 14px;
}
</style>
