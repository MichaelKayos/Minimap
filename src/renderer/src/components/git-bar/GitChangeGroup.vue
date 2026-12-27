<script setup lang="ts">
/**
 * Eine Dateigruppe unter „Änderungen“ (Konflikte, Vorgemerkt oder Geändert) mit
 * Kopfzeile, Gruppen-Aktionen und Dateizeilen.
 */
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { isShownDiff, type GitFileRow as FileRow } from '../../git-bar/file-rows'
import GitDiscardButton from './GitDiscardButton.vue'
import GitFileRow from '../git-review/GitFileRow.vue'
import GitStageButton from '../git-review/GitStageButton.vue'

defineProps<{
  groupKey: string
  caption: string
  rows: FileRow[]
  mode: 'stage' | 'unstage'
  groupActions: boolean
  allowDiscard: boolean
  resolve: boolean
  shownDiff: GitDiffTarget | undefined
}>()
const emit = defineEmits<{ open: [target: GitDiffTarget] }>()
</script>

<template>
  <div class="group" :class="`group-${groupKey}`">
    <span class="caption">{{ caption }}</span>
    <span class="count">{{ rows.length }}</span>
    <span v-if="groupActions" class="group-actions">
      <GitDiscardButton v-if="allowDiscard" :rows="rows" all />
      <GitStageButton :rows="rows" :mode="mode" all />
    </span>
  </div>
  <ul class="files" :class="`files-${groupKey}`">
    <GitFileRow
      v-for="row in rows"
      :key="row.key"
      :row="row"
      :current="isShownDiff(shownDiff, row.target)"
      @open="emit('open', row.target)"
    >
      <template #actions>
        <GitDiscardButton v-if="allowDiscard" :rows="[row]" />
        <GitStageButton :rows="[row]" :mode="mode" :resolve="resolve" />
      </template>
    </GitFileRow>
  </ul>
</template>

<style scoped>
.files {
  margin: 0;
  padding: 0 8px;
}

.group {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin: 0;
  padding: 2px 8px 0 16px;
  color: var(--hidden);
  font-size: var(--text-s);
}

.group .count {
  font-variant-numeric: tabular-nums;
}

/* „Alle vormerken“ und „Alle zurücknehmen“ beim Überfahren; mit der Tastatur erreichbar (I17). */
.group-actions {
  display: flex;
  margin-left: auto;
  opacity: 0;
}

.group:is(:hover, :focus-within) .group-actions {
  opacity: 1;
}
</style>
