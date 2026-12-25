<script setup lang="ts">
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import type { CommitRead } from '../../stores/git-history'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import GitCenterDiff from './GitCenterDiff.vue'
import GitCommitDetails from './GitCommitDetails.vue'
import GitCenterOrigins from './GitCenterOrigins.vue'
defineProps<{
  selection: { hash: string; read: CommitRead } | undefined
  target: GitDiffTarget | undefined
  base: string | undefined
  unborn: boolean
}>()
defineEmits<{ open: [target: GitDiffTarget]; retry: [hash: string]; refresh: [] }>()
const t = useGitCenterMessages()
</script>
<template>
  <div v-if="selection" class="details" :class="{ split: target }">
    <GitCenterOrigins :key="selection.hash" :hash="selection.hash" :file="target?.path" />
    <GitCommitDetails
      :key="selection.hash"
      :hash="selection.hash"
      :read="selection.read"
      :shown-diff="target"
      @open="$emit('open', $event)"
    />
    <button v-if="selection.read.kind === 'failed'" class="button small" @click="$emit('retry', selection.hash)">
      {{ t.gitBar.retry }}
    </button>
  </div>
  <GitCenterOrigins v-else-if="target" :key="target.path" hash="" :file="target.path" />
  <GitCenterDiff
    v-if="target"
    :key="JSON.stringify(target)"
    :target="target"
    :base="base"
    :unborn="unborn"
    @refresh="$emit('refresh')"
  />
  <p v-else-if="!selection">{{ t.gitCenter.hint }}</p>
</template>
<style scoped>
.details {
  overflow: auto;
  min-width: 0;
}
.split {
  max-height: 42%;
  border-bottom: 1px solid var(--line);
}
</style>
