<script setup lang="ts">
import { computed } from 'vue'
import type { ReferenceCatalog } from '../../git-bar/center-references'
import GitCenterRemotes from './GitCenterRemotes.vue'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import GitCenterWorktree from './GitCenterWorktree.vue'
import { useWorktreesStore } from '../../stores/worktrees'
import type { BranchesInfo, LocalBranch } from '../../../../shared/git/branches'
import type { GitBarReason } from '../../../../shared/git/git-bar'
defineProps<{
  catalog: ReferenceCatalog
  active: string
  branches: BranchesInfo | undefined
  reason: GitBarReason | undefined
}>()
defineEmits<{ retry: []; browse: [name: string] }>()
const trees = useWorktreesStore()
const messages = useGitCenterMessages()
const t = computed(() => messages.value.gitBar)
const c = computed(() => messages.value.gitCenter)
function tracking(b: LocalBranch) {
  return b.upstream ? [b.upstream, t.value.ahead(b.ahead), t.value.behind(b.behind)].join(' · ') : t.value.noUpstream
}
</script>
<template>
  <details v-if="trees.available || trees.worktrees.length" open>
    <summary>{{ c.trees }} · {{ trees.worktrees.length }}</summary>
    <GitCenterWorktree v-for="tree in trees.worktrees" :key="tree.path" :tree="tree" />
  </details>
  <p v-else>{{ c.trees }} · {{ c.unknown }}</p>
  <template v-if="branches">
    <details open>
      <summary>{{ c.local }} · {{ branches.local.length }}</summary>
      <button
        class="row"
        :aria-current="active === 'refs/heads/' + b.name"
        v-for="b in branches.local"
        :key="b.name"
        @click="$emit('browse', 'refs/heads/' + b.name)"
      >
        {{ b.current ? c.head + ' · ' : '' }}{{ b.name }}
        <small>{{ tracking(b) }}</small>
      </button>
    </details>
    <GitCenterRemotes :origin="branches.remote" :catalog="catalog" :active="active" @browse="$emit('browse', $event)" />
  </template>
  <p v-else-if="reason" role="alert">
    {{ c.readError(c.local, t.reasons[reason]) }}
    <button class="button small" @click="$emit('retry')">{{ t.retry }}</button>
  </p>
</template>
