<script setup lang="ts">
import type { DiffView } from '../../../../shared/git/diff-lines'
import type { ReviewFile, ReviewLine } from '../../git-bar/review-files'
import type { useLineNotes } from '../../composables/use-line-notes'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import GitDiffTable from '../ui/DiffTable.vue'
const props = defineProps<{
  current: ReviewFile
  view: DiffView
  gaps: ReviewLine[][]
  enabled: boolean
  lines: ReturnType<typeof useLineNotes>
}>()
const t = useMessages()
const { index: rowIndex, selected, active, click, move } = props.lines
</script>
<template>
  <GitDiffTable :view="view" :gaps="gaps">
    <template #line="{ line }">
      <button
        v-if="enabled"
        type="button"
        class="note-line"
        :data-note-row="rowIndex(line)"
        :tabindex="rowIndex(line) === active ? 0 : -1"
        :aria-pressed="selected(line)"
        :aria-label="
          t.workflow.ticketNotes.add +
          ' · ' +
          current.path +
          ':' +
          (line.new ?? line.old) +
          ' (' +
          (line.new === null ? t.workflow.ticketNotes.old : t.workflow.ticketNotes.new) +
          ')'
        "
        aria-keyshortcuts="Control+Enter Meta+Enter"
        @click="click(line)"
        @keydown.up.stop.prevent="move($event, -1)"
        @keydown.down.stop.prevent="move($event, 1)"
      >
        <AppIcon name="plus" />
      </button>
      <slot name="line" :file="current" :line="line" />
    </template>
  </GitDiffTable>
</template>
<style scoped>
.review .note-line {
  display: inline-flex;
  justify-content: center;
  vertical-align: middle;
  padding: 0;
  width: 1.55em;
  line-height: 1.4;
  margin-right: 8px;
  font-weight: 600;
  user-select: none;
  color: var(--hidden);
}
.review .note-line[aria-pressed='true'],
.review .note-line:hover {
  background: var(--accent-bg);
  color: var(--accent);
}
</style>
