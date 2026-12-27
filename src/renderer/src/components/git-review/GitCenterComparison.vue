<script setup lang="ts">
import { computed, ref } from 'vue'
import { api } from '../../app/api'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useDiffRead } from '../../composables/use-diff-read'
import { reportError } from '../../errors/report-error'
import { commitFileRows } from '../../git-bar/file-rows'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { shortHash } from '../../git-bar/commit-labels'
import DiffBody from '../ui/DiffBody.vue'
import GitDetailsFiles from './GitDetailsFiles.vue'
import GitCenterPreview from './GitCenterPreview.vue'
const props = defineProps<{ range: { base: string; tip: string } }>()
const t = useGitCenterMessages()
const target = ref<GitDiffTarget>()
const loading = ref(false)
const fixed = ref<{ base: string; tip: string }>()
const { answer, view, truncated, reason, load } = useDiffRead(
  () =>
    api.gitBar.compare(target.value && fixed.value ? { ...fixed.value, path: target.value.path } : { ...props.range }),
  (error) => reportError('Vergleich im Git-Kontrollzentrum lesen', error)
)
const rows = computed(() => (answer.value ? commitFileRows({ hash: answer.value.tip, files: answer.value.files }) : []))
const remaining = computed(() => (answer.value?.fileCount ?? 0) - rows.value.length)
const caption = computed(() => (answer.value ? t.value.gitBar.details.files(answer.value.fileCount) : ''))
async function choose(file?: GitDiffTarget) {
  target.value = file
  loading.value = true
  await load()
  if (answer.value) fixed.value = { base: answer.value.base, tip: answer.value.tip }
  loading.value = false
}
void choose()
</script>
<template>
  <p v-if="reason" role="alert">
    {{ t.gitBar.reasons[reason] }} <button class="button small" @click="choose(target)">{{ t.gitBar.retry }}</button>
  </p>
  <p v-else-if="loading" role="status">{{ t.gitBar.loading }}</p>
  <template v-else-if="fixed">
    <small>{{ shortHash(fixed.base) }} → {{ shortHash(fixed.tip) }}</small>
    <GitCenterPreview :query="{ kind: 'mergeBase', ...fixed }" />
    <div v-if="rows.length" class="files">
      <GitDetailsFiles :caption="caption" :rows="rows" :shown-diff="target" @open="choose" />
      <p v-if="remaining">{{ t.gitCenter.truncated }}</p>
    </div>
    <p v-else>{{ t.gitCenter.noChanges }}</p>
    <DiffBody
      v-if="target"
      :label="target.path"
      :view="view"
      :truncated="truncated"
      :failure="undefined"
      :words="t.gitBar.diff"
    />
  </template>
</template>
<style scoped>
.files {
  max-height: 38%;
  overflow: auto;
  padding: 6px 12px;
  border-block: 1px solid var(--line);
}
small,
p {
  padding: 4px 12px;
  margin: 0;
}
</style>
