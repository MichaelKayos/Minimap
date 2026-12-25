<script setup lang="ts">
import { computed } from 'vue'
import type { WorkingState } from '../../../../shared/git/working-changes'
import type { BranchesInfo } from '../../../../shared/git/branches'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { currentLocale } from '../../composables/use-i18n'
import { usePluginStates } from '../../composables/use-plugin-states'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useRepositoryState } from '../../composables/use-repository-state'
import { repositoryHealth } from '../../git-bar/center-health'
import { nameOf } from '../../pull-requests/list'
import { openRequests } from '../../pull-requests/page'
import { worktreeName } from '../../../../shared/git/worktrees'
const props = defineProps<{ working: WorkingState; branches: BranchesInfo | undefined }>()
defineEmits<{ browse: [name: string]; open: [file: GitDiffTarget] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const prs = usePullRequestsStore()
const { worktrees, operation } = useRepositoryState()
const { running } = usePluginStates()
const actions = useSidebarActions()
const enabled = computed(() => running.value.has('pull-requests'))
const snapshot = computed(() => (enabled.value ? prs.snapshot : undefined))
const health = computed(() => repositoryHealth(props.working, props.branches, worktrees.value, snapshot.value))
const groups = ['divergent', 'ahead', 'noTracking'] as const
function branchCount(group: (typeof groups)[number]) {
  return props.branches ? health.value[group].length : c.value.unknown
}
const failures = computed(() => (snapshot.value?.syncedAt ? health.value.failed.length : c.value.unknown))
const reviewCount = computed(() => (snapshot.value ? health.value.reviews.length : c.value.unknown))
const reviews = computed(() =>
  health.value.reviews.map((pr) => ({
    id: pr.id,
    title: nameOf(pr),
    suffix: pr.platform?.signals?.ci === 'failed' ? c.value.ciFailed : ''
  }))
)
const stamp = computed(() =>
  snapshot.value?.syncedAt ? new Date(snapshot.value.syncedAt).toLocaleString(currentLocale()) : c.value.unknown
)
const needsRequests = computed(() => enabled.value && !snapshot.value && !prs.loading)
function toggle(event: Event) {
  if (event.target instanceof HTMLDetailsElement && event.target.open && needsRequests.value) void prs.load()
}
async function openRequest(id: string) {
  if (enabled.value && (await openRequests(actions))) prs.open(id)
}
</script>
<template>
  <details class="health" @toggle="toggle">
    <summary>
      {{ c.health }}
      <span v-if="operation">{{ messages.gitBar.changes.operation[operation] }}</span>
      <span :class="{ warn: health.conflicts.length }">{{ c.conflictCount }} · {{ health.conflicts.length }}</span>
      <span>{{ c.dirty }} · {{ c.count(working.changes.length) }}</span>
      <span :class="{ warn: health.divergent.length }">{{ c.divergent }} · {{ branchCount('divergent') }}</span>
      <span v-if="enabled" :class="{ warn: health.failed.length }">{{ c.ciFailed }} · {{ failures }}</span>
    </summary>
    <div class="columns">
      <section>
        <strong>{{ messages.gitBar.changes.title }}</strong>
        <button
          v-for="file in health.conflicts"
          :key="file.path"
          class="row"
          @click="$emit('open', { kind: 'unstaged', path: file.path, from: file.from })"
        >
          {{ file.path }}
        </button>
        <p>{{ c.trees }} · {{ c.dirty }} · {{ health.dirty.length }}</p>
        <button v-for="tree in health.dirty" :key="tree.path" class="row" @click="actions.openWorktree(tree.path)">
          {{ tree.branch ?? worktreeName(tree.path) }}
        </button>
        <p v-for="tree in health.missing" :key="tree.path">{{ c.missing }} · {{ tree.path }}</p>
      </section>
      <section>
        <strong>{{ c.local }}</strong>
        <details v-for="group in groups" :key="group">
          <summary>{{ c[group] }} · {{ branchCount(group) }}</summary>
          <button
            v-for="branch in health[group]"
            :key="branch.name"
            class="row"
            @click="$emit('browse', 'refs/heads/' + branch.name)"
          >
            {{ branch.name }}
            <small>{{ messages.gitBar.ahead(branch.ahead) }} · {{ messages.gitBar.behind(branch.behind) }}</small>
          </button>
        </details>
      </section>
      <section v-if="enabled">
        <strong>{{ c.attention }} · {{ reviewCount }}</strong>
        <small>{{ stamp }} · {{ c.unknownCi }} · {{ health.unknown.length }}</small>
        <button v-for="pr in reviews" :key="pr.id" class="row" @click="openRequest(pr.id)">
          {{ pr.title }} <small>{{ pr.suffix }}</small>
        </button>
      </section>
    </div>
  </details>
</template>
<style scoped>
.health {
  border-bottom: 1px solid var(--line);
  max-height: 38%;
  overflow: auto;
  flex: none;
}
.health > summary {
  border: 0;
}
summary span {
  display: inline-block;
  font-weight: 400;
  margin-left: 16px;
  color: var(--muted);
}
.warn {
  color: var(--amber);
}
.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(205px, 100%), 1fr));
  gap: 16px;
  padding: 8px 12px 12px;
}
.columns p,
.columns summary,
.columns .row {
  padding: 5px 0;
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
