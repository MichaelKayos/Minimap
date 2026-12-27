<script setup lang="ts">
/**
 * Tabelle der Diff-Hunks in einem Diff-Feld (git/06, I20), der Git-Leiste wie der
 * Ansicht eines Worktrees (worktree-management/30): alte/neue Zeilennummern,
 * ＋/− als Zeichen und unsichtbare Beschreibung für Screenreader. Mit `wrap` brechen lange Zeilen um, statt seitlich
 * zu rollen (der Diff vor dem Schreiben einer Projektdatei, mcp-server/08). `sides` lässt eine Spalte der Nummern weg,
 * die keine Zeile trägt (der neue Skill, workflows/32).
 */
import type { DiffView } from '../../../../shared/git/diff-lines'
import { useMessages } from '../../composables/use-i18n'

import GitDiffNumbers from './GitDiffNumbers.vue'
import { computed, ref } from 'vue'
import type { ReviewLine } from '../../git-bar/review-files'
const props = defineProps<{
  view: DiffView
  gaps?: ReviewLine[][]
  wrap?: boolean
  sides?: readonly ('old' | 'new')[] | undefined
}>()
const sides = computed(() => props.sides ?? (['old', 'new'] as const))
const expanded = ref(new Set<number>())
const groups = computed(() => {
  const items = props.view.hunks.map((hunk, i) => ({ header: hunk.header, lines: hunk.lines, gap: props.gaps?.[i] }))
  const last = props.gaps?.[items.length]
  if (last?.length) items.push({ header: '', lines: [], gap: last })
  return items
})
function toggle(at: number) {
  if (expanded.value.has(at)) expanded.value.delete(at)
  else expanded.value.add(at)
}

const t = useMessages()

function markOf(kind: 'added' | 'removed' | 'context'): { symbol: string; label: string } | undefined {
  if (kind === 'added') return { symbol: '＋', label: t.value.gitBar.diff.added }
  if (kind === 'removed') return { symbol: '−', label: t.value.gitBar.diff.removed }
  return undefined
}
</script>

<template>
  <table :class="{ wrap }">
    <tbody v-for="(hunk, at) in groups" :key="at">
      <tr v-if="hunk.gap?.length" class="gap">
        <td :colspan="sides.length + 2">
          <button type="button" :aria-expanded="expanded.has(at)" @click="toggle(at)">
            {{ t.gitBar.review.lines(hunk.gap.length) }}
          </button>
        </td>
      </tr>
      <tr v-for="line in expanded.has(at) ? hunk.gap : []" :key="'context' + line.new" class="context">
        <GitDiffNumbers :line="line" :sides="sides" />
        <td class="mark"></td>
        <td class="text">{{ line.text }}</td>
      </tr>
      <tr v-if="hunk.header" class="hunk">
        <td :colspan="sides.length" class="number"></td>
        <td class="mark"></td>
        <td class="text">{{ hunk.header }}</td>
      </tr>
      <tr v-for="(line, row) in hunk.lines" :key="row" :class="line.kind">
        <GitDiffNumbers :line="line" :sides="sides" />
        <td class="mark">
          <template v-if="markOf(line.kind)">
            <span aria-hidden="true">{{ markOf(line.kind)!.symbol }}</span>
            <span class="visually-hidden">{{ markOf(line.kind)!.label }}</span>
          </template>
        </td>
        <td class="text"><slot name="line" :line="line" />{{ line.text }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.gap button {
  background: var(--sidebar);
  color: var(--muted);
  border: 0;
  border-radius: var(--radius-s);
  padding: 4px 12px;
  cursor: pointer;
  font: inherit;
}
.gap button:hover {
  background: var(--hover);
  color: var(--text);
}
.gap button::before {
  content: '› ';
}
.gap button[aria-expanded='true']::before {
  content: '⌄ ';
}
table {
  min-width: 100%;
  border-collapse: collapse;
}

table.wrap {
  width: 100%;
}

.wrap .text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

table :deep(td) {
  padding: 0 10px;
  white-space: pre;
  vertical-align: top;
}

table :deep(.number) {
  width: 1%;
  min-width: 46px;
  color: var(--hidden);
  text-align: right;
  user-select: none;
  font-variant-numeric: tabular-nums;
}

.mark {
  width: 1%;
  padding: 0 4px;
  color: var(--hidden);
  user-select: none;
}

.added {
  background: var(--diff-added-bg);
}

/* Auf getöntem Grund reicht `--hidden` nicht für 4,5:1; die Nummern nehmen dort `--muted`. */
.added :deep(.number),
.removed :deep(.number) {
  color: var(--muted);
}

.added .mark {
  color: var(--green);
}

.removed {
  background: var(--diff-removed-bg);
}

.removed .mark {
  color: var(--red);
}

.hunk td {
  padding-top: 10px;
  padding-bottom: 4px;
  color: var(--hidden);
}
</style>
