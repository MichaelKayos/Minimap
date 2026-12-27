<script setup lang="ts">
/**
 * Eine Datei in der Git-Leiste (git/06): Buchstabe (Wort im Tooltip), Name,
 * Ordner und Zeilen. Unter „Änderungen“ und in den Details eines Commits
 * gleich; ein Klick öffnet ihren Diff im Feld. Rechts ist Platz für Knöpfe
 * beim Überfahren (`actions`: ＋ und −, git-integration/05; später Verwerfen);
 * solange sie stehen, weichen die Zeilen.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { GitFileRow } from '../../git-bar/file-rows'

const props = defineProps<{ row: GitFileRow; current?: boolean }>()
const emit = defineEmits<{ open: [] }>()
const slots = defineSlots<{ actions?: () => unknown }>()

const t = useMessages()
const kind = computed(() => t.value.gitBar.kinds[props.row.change])
const counted = computed(() => {
  const lines = props.row.lines
  return lines && lines.added !== null && lines.deleted !== null ? { added: lines.added, deleted: lines.deleted } : null
})
const binary = computed(() => props.row.lines !== null && props.row.lines.added === null)
</script>

<template>
  <li class="git-file" :class="{ 'has-actions': !!slots.actions }">
    <button
      type="button"
      class="file-row"
      :aria-current="current ? 'true' : undefined"
      :title="row.path"
      @click="emit('open')"
    >
      <span class="kind" :class="{ conflict: row.change === 'conflict' }" :title="kind.word"
        ><span aria-hidden="true">{{ kind.letter }}</span><span class="visually-hidden">{{ kind.word }}</span></span
      >
      <span class="name" :class="{ removed: row.change === 'deleted' }">{{ row.name }}</span>
      <span class="folder"><bdi>{{ row.folder }}</bdi></span>
      <span v-if="counted" class="delta" :aria-label="t.gitBar.lines(counted.added, counted.deleted)"
        >+{{ counted.added }} −{{ counted.deleted }}</span
      >
      <span v-else-if="binary" class="delta">{{ t.gitBar.binary }}</span>
    </button>
    <span v-if="slots.actions" class="row-actions"><slot name="actions"></slot></span>
  </li>
</template>

<style scoped>
.git-file {
  display: flex;
  align-items: center;
  list-style: none;
}

.file-row {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 26px;
  padding: 0 8px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-m);
  text-align: left;
  cursor: pointer;
}

.file-row:hover {
  background: var(--hover);
}

.file-row[aria-current='true'] {
  background: var(--selected);
}

.file-row:focus-visible {
  outline-offset: -2px;
}

.kind {
  flex: none;
  width: 1ch;
  color: var(--hidden);
  font: var(--text-s) var(--mono);
  text-align: center;
}

.kind.conflict {
  color: var(--red);
  font-weight: 700;
}

.name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.name.removed {
  color: var(--muted);
  text-decoration: line-through;
  text-decoration-color: var(--hidden);
}

/* Der Ordner kürzt vorn: Das Ende des Pfads sagt mehr. */
.folder {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  color: var(--hidden);
  font-size: var(--text-s);
  white-space: nowrap;
  text-overflow: ellipsis;
  direction: rtl;
  text-align: left;
}

.folder bdi {
  direction: ltr;
}

/* Knöpfe beim Überfahren oder mit dem Fokus in der Zeile; die Zeilen weichen ihnen (I17). */
.row-actions {
  display: none;
  flex: none;
  align-items: center;
}

.git-file:is(:hover, :focus-within) .row-actions {
  display: flex;
}

.git-file.has-actions:is(:hover, :focus-within) .delta {
  display: none;
}

.delta {
  flex: none;
  color: var(--hidden);
  font: var(--text-s) var(--mono);
  font-variant-numeric: tabular-nums;
}
</style>
