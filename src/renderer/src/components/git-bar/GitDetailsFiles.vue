<script setup lang="ts">
/**
 * Dateiliste unter einem geöffneten Commit oder Stash (git/06, git-integration/10):
 * Überschrift, Zeilen mit Diff-Öffner und optionaler Hinweis auf weitere Dateien.
 */
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { isShownDiff, type GitFileRow as FileRow } from '../../git-bar/file-rows'
import GitFileRow from './GitFileRow.vue'

defineProps<{
  caption: string
  rows: FileRow[]
  moreText?: string | undefined
  shownDiff: GitDiffTarget | undefined
}>()
const emit = defineEmits<{ open: [target: GitDiffTarget] }>()
</script>

<template>
  <p class="files-caption">{{ caption }}</p>
  <ul class="files">
    <GitFileRow
      v-for="row in rows"
      :key="row.key"
      :row="row"
      :current="isShownDiff(shownDiff, row.target)"
      @open="emit('open', row.target)"
    />
  </ul>
  <p v-if="moreText" class="more-files">{{ moreText }}</p>
</template>

<style scoped>
.files-caption {
  margin: 2px 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.files {
  margin: 0 -8px;
  padding: 0;
}

.more-files {
  margin: 0;
  padding: 2px 8px;
  color: var(--hidden);
  font-size: var(--text-s);
}
</style>
