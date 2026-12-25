<script setup lang="ts">
/**
 * Zähler und Treffer in einer Zeile, die Treffer rechts. „braucht dich“ und
 * „läuft“ filtern die Karten, wie im Raster (`toggle`). Hinter den Zählern das
 * Wort „Autopilot“ (workflow-board/62, Q105) und „Fastlane“ (workflows/87), wenn das Feature so markiert ist.
 */
import { computed } from 'vue'
import type { countTickets } from '../../../../shared/workflow/board'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import AppIcon from '../ui/AppIcon.vue'
import {
  attentionItems as attentionItemsOf,
  closedHidden as closedHiddenOf,
  type Attention
} from '../../workflow/board-view'

const props = defineProps<{
  attention: Attention | undefined
  counts: ReturnType<typeof countTickets>
  /** So viele Tickets zeigen Suche und Filter gerade. */
  shown: number
}>()
const emit = defineEmits<{ toggle: [status: Attention] }>()
const board = useWorkflowStateStore()
const boardSessions = useWorkflowSessionsStore()
const navigation = useWorkflowNavigationStore()
const t = useMessages()

const all = computed(() => board.featureTickets)
const attentionItems = computed(() =>
  attentionItemsOf(boardSessions.boardAttention, props.attention, t.value.workflow.needsYou)
)
/** Wie viele geschlossene „Nur offene“ gerade ausblendet, für den Zähler. */
const closedHidden = computed(() => closedHiddenOf(all.value, navigation.openOnly))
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
      <li v-if="counts.blocked">
        <AppIcon name="lock" class="small" /><strong>{{ counts.blocked }}</strong> {{ t.workflow.counts.blocked }}
      </li>
      <li v-if="counts.closed">
        <AppIcon name="check" class="small" /><strong>{{ counts.closed }}</strong> {{ t.workflow.counts.closed }}
      </li>
      <li v-if="counts.archived">
        <AppIcon name="archive" class="small" /><strong>{{ counts.archived }}</strong> {{ t.workflow.counts.archived }}
      </li>
    </ul>
    <span v-if="board.feature?.autopilot && !board.feature.sunset" class="quiet-badge">{{ t.autopilot.name }}</span>
    <span v-if="board.feature?.fastlane && !board.feature.sunset" class="quiet-badge">{{
      t.workflow.features.fastlane
    }}</span>
    <span class="result-count" role="status">
      {{ t.workflow.board.shown(shown, all.length)
      }}<template v-if="closedHidden"> · {{ t.workflow.board.closedHidden(closedHidden) }}</template>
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

/* „braucht dich“ und „läuft“: Zähler, die filtern, wie im Raster (styles/components.css). */
.count-filter .status-word {
  font-variant-numeric: tabular-nums;
}

.result-count {
  margin-left: auto;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
</style>
