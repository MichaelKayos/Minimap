<script setup lang="ts">
/**
 * Zähler und Treffer in einer Zeile, die Treffer rechts. „braucht dich“ und
 * „läuft“ filtern die Karten, wie im Raster (`toggle`).
 */
import { computed } from 'vue'
import { countTickets, isClosed } from '../../../../shared/workflow/board'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import type { Attention } from './board-view'

const props = defineProps<{
  attention: Attention | undefined
  counts: ReturnType<typeof countTickets>
  /** So viele Tickets zeigen Suche und Filter gerade. */
  shown: number
}>()
const emit = defineEmits<{ toggle: [status: Attention] }>()
const workflow = useWorkflowStore()
const t = useMessages()

const all = computed(() => workflow.featureTickets)
const attentionItems = computed(() => {
  const counts = workflow.boardAttention
  return ([
    { status: 'needs-you' as const, count: counts.needsYou, text: t.value.workflow.needsYou.count(counts.needsYou) },
    { status: 'running' as const, count: counts.running, text: t.value.workflow.needsYou.running(counts.running) }
  ]).filter(({ status, count }) => count > 0 || props.attention === status)
})
/** Wie viele geschlossene „Nur offene“ gerade ausblendet, für den Zähler. */
const closedHidden = computed(() => (workflow.openOnly ? all.value.filter(isClosed).length : 0))
</script>

<template>
  <div class="summary-row">
    <ul class="summary" :aria-label="t.workflow.counts.label">
      <li v-for="item in attentionItems" :key="item.status" :class="`status-${item.status}`">
        <button
          type="button"
          class="count-filter"
          :aria-pressed="attention === item.status"
          :title="t.workflow.board.attentionFilter"
          @click="emit('toggle', item.status)"
        >
          <span class="status-dot" aria-hidden="true"></span><span class="status-word">{{ item.text }}</span>
        </button>
      </li>
      <li><strong>{{ counts.open }}</strong> {{ t.workflow.counts.open }}</li>
      <li v-if="counts.blocked"><AppIcon name="lock" /><strong>{{ counts.blocked }}</strong> {{ t.workflow.counts.blocked }}</li>
      <li v-if="counts.closed"><AppIcon name="check" /><strong>{{ counts.closed }}</strong> {{ t.workflow.counts.closed }}</li>
      <li v-if="counts.archived"><AppIcon name="archive" /><strong>{{ counts.archived }}</strong> {{ t.workflow.counts.archived }}</li>
    </ul>
    <span class="result-count" role="status">
      {{ t.workflow.board.shown(shown, all.length) }}<template v-if="closedHidden"> · {{ t.workflow.board.closedHidden(closedHidden) }}</template>
    </span>
  </div>
</template>

<style scoped>
/* Zähler und Treffer in einer Zeile, die Treffer rechts. */
.summary-row {
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin-top: 8px;
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.summary li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.summary strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.summary .ui-icon {
  width: 14px;
  height: 14px;
}

/* „braucht dich“ und „läuft“: Zähler, die filtern, wie im Raster. */
.count-filter {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -3px -7px;
  padding: 3px 7px;
  color: inherit;
  font: inherit;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-round);
  cursor: pointer;
}

.count-filter:hover {
  background: var(--hover);
}

.count-filter[aria-pressed='true'] {
  color: var(--text);
  background: var(--surface);
  border-color: var(--status-color, var(--line));
}

.count-filter .status-word {
  font-variant-numeric: tabular-nums;
}

.status-dot {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: var(--radius-round);
  background: var(--status-color, var(--muted));
}

.result-count {
  margin-left: auto;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

@media (forced-colors: active) {
  .status-dot {
    border: 1px solid CanvasText;
  }
}
</style>
