<script setup lang="ts">
/**
 * Die Commits des Branches seit der Abzweigung in der Ansicht eines Worktrees
 * (worktree-management/16), je einer zum Aufklappen (WorktreeCommit.vue, 34). Die
 * Zahl in der Überschrift zählt alle, auch über der Grenze des Hauptprozesses.
 */
import { computed, ref, watch } from 'vue'
import { MAX_DETAIL_COMMITS, type BranchCommit } from '../../../../shared/git/worktree-details'
import { commitOf } from '../../../../shared/git/worktree-diff'
import { useMessages } from '../../composables/use-i18n'
import { SHOWN_COMMITS, type Place } from '../../sessions/worktree-details'
import { useWorktreeCommitsStore } from '../../stores/worktree-commits'
import { useWorktreeFilesStore } from '../../stores/worktree-files'
import WorktreeCommit from './WorktreeCommit.vue'
import WorktreeListSection from './WorktreeListSection.vue'

const props = defineProps<{
  /** `undefined`: Git sagte dazu nichts Lesbares. */
  commits: BranchCommit[] | undefined
  total: number
  place: Place & { worktree: string }
  /** Die Ansicht ist verborgen, etwa hinter dem Diff. */
  hidden: boolean
}>()

const t = useMessages()
const store = useWorktreeCommitsStore()
const files = useWorktreeFilesStore()
const limit = ref(SHOWN_COMMITS)

/** Ein aufgeklappter Commit, oder der, aus dessen Diff es zurückgeht, stünde hinter „und n weitere“. */
const needsAll = computed(() => {
  const returning = files.returnTo && commitOf(files.returnTo.comparison)
  return props.commits?.slice(SHOWN_COMMITS).some(({ hash }) => store.opened.has(hash) || hash === returning)
})
watch(
  needsAll,
  (needed) => {
    if (needed) limit.value = Math.max(limit.value, MAX_DETAIL_COMMITS)
  },
  { immediate: true }
)
</script>

<template>
  <WorktreeListSection
    v-model:limit="limit"
    class="worktree-commits"
    section="commits"
    :heading="t.environment.worktree.details.commits"
    :items="commits"
    :total="total"
    :empty="t.environment.worktree.details.noCommits"
    :key-of="(commit) => commit.hash"
  >
    <template #item="{ item: commit }">
      <WorktreeCommit :commit="commit" :place="place" :hidden="hidden" />
    </template>
  </WorktreeListSection>
</template>
