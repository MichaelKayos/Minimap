<script setup lang="ts">
import { computed } from 'vue'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import AppIcon from '../ui/AppIcon.vue'
import GitStageButton from './GitStageButton.vue'
import { useGitCommitStore } from '../../stores/git-commit'
import { changeGroups, isShownDiff } from '../../git-bar/file-rows'
import type { WorkingState } from '../../../../shared/git/working-changes'
const commit = useGitCommitStore()
const props = defineProps<{ working: WorkingState; target: GitDiffTarget | undefined }>()
defineEmits<{ open: [target: GitDiffTarget] }>()
const groups = computed(() => {
  const files = changeGroups(props.working.changes)
  const all = [
    [c.value.conflicts, files.conflicts],
    [t.value.changes.staged, files.staged],
    [t.value.changes.unstaged, files.unstaged]
  ] as const
  return all.filter(([, rows]) => rows.length)
})

const messages = useGitCenterMessages()
const t = computed(() => messages.value.gitBar)
const c = computed(() => messages.value.gitCenter)
</script>
<template>
  <h2>{{ t.changes.title }} · {{ c.count(working.changes.length) }}</h2>
  <p v-if="!working.changes.length">{{ t.changes.clean }}</p>
  <details v-for="[label, files] in groups" :key="label" open>
    <summary>{{ label }} · {{ files.length }}</summary>
    <div v-for="file in files" :key="file.key" class="change">
      <button class="row" :aria-pressed="isShownDiff(target, file.target)" @click="$emit('open', file.target)">
        <AppIcon name="right" class="row-arrow" />
        <bdi>{{ file.path }}</bdi>
        <small
          >{{ file.target.kind === 'staged' ? t.changes.staged : c.files }} · {{ t.kinds[file.change].word }}</small
        >
      </button>
      <GitStageButton
        :rows="[file]"
        :mode="file.target.kind === 'staged' ? 'unstage' : 'stage'"
        :resolve="file.change === 'conflict'"
      />
    </div>
  </details>
  <p v-if="commit.failure" role="alert">{{ messages.gitActions.reasons[commit.failure.reason] }}</p>
</template>
<style scoped>
.change {
  display: flex;
  align-items: center;
  padding-right: 6px;
}
.change .row {
  flex: 1;
  min-width: 0;
}
</style>
