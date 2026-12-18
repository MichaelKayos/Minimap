<script setup lang="ts">
/**
 * Tabelle der Diff-Hunks in einem Diff-Feld (git/06, I20), der Git-Leiste wie der
 * Ansicht eines Worktrees (worktree-management/30): alte/neue Zeilennummern,
 * ＋/− als Zeichen und unsichtbare Beschreibung für Screenreader.
 */
import type { DiffView } from '../../../../shared/git/diff-lines'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ view: DiffView }>()

const t = useMessages()

function markOf(kind: 'added' | 'removed' | 'context'): { symbol: string; label: string } | undefined {
  if (kind === 'added') return { symbol: '＋', label: t.value.gitBar.diff.added }
  if (kind === 'removed') return { symbol: '−', label: t.value.gitBar.diff.removed }
  return undefined
}
</script>

<template>
  <table>
    <tbody v-for="(hunk, at) in view.hunks" :key="at">
      <tr class="hunk">
        <td class="number"></td>
        <td class="number"></td>
        <td class="mark"></td>
        <td class="text">{{ hunk.header }}</td>
      </tr>
      <tr v-for="(line, row) in hunk.lines" :key="row" :class="line.kind">
        <td class="number">{{ line.old ?? '' }}</td>
        <td class="number">{{ line.new ?? '' }}</td>
        <td class="mark">
          <template v-if="markOf(line.kind)">
            <span aria-hidden="true">{{ markOf(line.kind)!.symbol }}</span>
            <span class="visually-hidden">{{ markOf(line.kind)!.label }}</span>
          </template>
        </td>
        <td class="text">{{ line.text }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
table {
  min-width: 100%;
  border-collapse: collapse;
}

td {
  padding: 0 10px;
  white-space: pre;
  vertical-align: top;
}

.number {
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
