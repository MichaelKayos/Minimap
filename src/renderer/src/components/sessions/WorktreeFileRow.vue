<script setup lang="ts">
/**
 * Eine Datei in der Ansicht eines Worktrees (worktree-management/16): Pfad, bei
 * Umbenennung `alt → neu`, die Art als Wort, die Vormerkung und die Zeilen.
 * Mit einem Ziel ein Knopf, der sie öffnet; eine gelöschte bleibt Text.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { FileRow } from '../../sessions/worktree-details'

const props = defineProps<{ row: FileRow }>()
const emit = defineEmits<{ open: [] }>()

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
const counted = computed(() => (props.row.lines === 'binary' ? undefined : props.row.lines))
</script>

<template>
  <component
    :is="row.target ? 'button' : 'span'"
    :type="row.target ? 'button' : undefined"
    class="file-row"
    :class="{ openable: !!row.target }"
    @click="row.target && emit('open')"
  >
    <span class="path truncate">
      <template v-if="row.from"
        ><bdi>{{ row.from }}</bdi><span class="rename-arrow" aria-hidden="true">→</span></template
      ><bdi>{{ row.path }}</bdi>
    </span>
    <span class="word">{{ row.word }}</span>
    <span v-if="row.staging" class="staging">{{ row.staging }}</span>
    <span v-if="row.lines === 'binary'" class="lines">{{ words.binary }}</span>
    <span v-if="counted" class="lines" :aria-label="words.lines(counted.added, counted.deleted)">
      <span class="added">+{{ counted.added }}</span> <span class="deleted">−{{ counted.deleted }}</span>
    </span>
  </component>
</template>

<style scoped>
.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 28px;
  padding: 0 8px;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  font-size: var(--text-m);
  text-align: left;
}

.file-row.openable {
  cursor: pointer;
}

.file-row.openable:hover {
  color: var(--text);
  background: var(--hover);
}

.path {
  flex: 1;
  min-width: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: nowrap;
}

.word,
.staging,
.lines {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-s);
}

.lines {
  font-family: var(--mono);
}

.added {
  color: var(--green);
}

.deleted {
  color: var(--red);
}
.rename-arrow {
  margin: 0 0.35em;
}
</style>
