<script setup lang="ts">
/**
 * Die Zähler je Status über dem Raster (EnvironmentView.vue). Sie filtern das
 * Raster (U6); mit Filter steht dahinter „Alle zeigen“ (F14).
 */
import type { SessionStatus } from '../../../../shared/session'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { countDisabled, countTitle } from '../../sessions/status-filter'
import { statusClass, statusCountWord } from '../../sessions/status'

defineProps<{
  counts: { status: SessionStatus; count: number | undefined }[]
  statusFilter: SessionStatus | undefined
}>()
const emit = defineEmits<{ toggle: [status: SessionStatus]; showAll: [] }>()

const t = useMessages()

function filterTitle(status: SessionStatus): string {
  return countTitle(status, shortcut.command('go-nextNeedsYou'))
}
</script>

<template>
  <span id="count-filter-hint" class="visually-hidden">{{ t.environment.view.filterHint }}</span>
  <ul class="counts" :aria-label="t.environment.view.countsLabel">
    <li v-for="{ status, count } in counts" :key="status" :class="statusClass(status)">
      <button
        type="button"
        class="count-filter"
        :aria-pressed="statusFilter === status"
        :disabled="countDisabled(statusFilter, { status, count })"
        :title="filterTitle(status)"
        aria-describedby="count-filter-hint"
        @click="emit('toggle', status)"
      >
        <span class="status-dot" aria-hidden="true"></span>
        <span><strong class="status-word">{{ count }}</strong> {{ statusCountWord(status, count ?? 0) }}</span>
      </button>
    </li>
    <!-- Mit Filter: der Weg zurück zu allen, sichtbar statt nur im Tooltip (F14). -->
    <li v-if="statusFilter" class="show-all">
      <button
        type="button"
        class="count-filter"
        :title="`${t.environment.view.showAll} (Esc)`"
        @click="emit('showAll')"
      >
        {{ t.environment.view.showAll }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 17px;
  margin: 0 0 20px;
  padding: 0 0 17px;
  border-bottom: 1px solid var(--line);
  list-style: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.count-filter:hover:not(:disabled) {
  background: var(--hover);
}

.count-filter[aria-pressed='true'] {
  color: var(--text);
  background: var(--surface);
  border-color: var(--status-color, var(--line));
}

.count-filter:disabled {
  cursor: default;
}

/* „Alle zeigen“: hinter den Zählern, ohne Punkt, im Ton des Texts. */
.show-all .count-filter {
  color: var(--text);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--status-color, var(--muted));
}

.counts strong {
  font-variant-numeric: tabular-nums;
}

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
@media (forced-colors: active) {
  .status-dot {
    border: 1px solid CanvasText;
  }
}
</style>
