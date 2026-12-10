<script setup lang="ts">
/**
 * Der Stand eines Epics über alle Tickets seiner sichtbaren Features: ein
 * Balken und die Zähler offen, blockiert, geschlossen, so wie in der Zeile
 * eines Features; `FeatureRow.vue` nutzt ihn auch. Ohne Tickets steht „Keine Tickets“.
 */
import type { Sums } from '../../../../shared/workflow/backlog'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

/** Auch die Zähler eines Features (`FeatureRow.vue`): nur, was der Stand zeigt. */
defineProps<{ sums: Pick<Sums, 'total' | 'done' | 'stuck' | 'open' | 'blocked' | 'closed'> }>()

const t = useMessages()
</script>

<template>
  <template v-if="sums.total">
    <span class="bar" aria-hidden="true">
      <span class="done" :style="{ width: `${sums.done}%` }" />
      <span class="stuck" :style="{ width: `${sums.stuck}%` }" />
    </span>
    <span class="counts">
      <span class="count-group">
        <span :class="{ zero: !sums.open }"><strong>{{ sums.open }}</strong> {{ t.workflow.counts.open }}</span>
        <span v-if="sums.blocked" class="blocked"
          >{{ t.workflow.counts.blockedOf('lead') }} <AppIcon name="lock" /><strong>{{ sums.blocked }}</strong>
          {{ t.workflow.counts.blocked }}{{ t.workflow.counts.blockedOf('trail') }}</span
        >
      </span>
      <span class="separator" aria-hidden="true">·</span>
      <span :class="{ zero: !sums.closed }"><strong>{{ sums.closed }}</strong> {{ t.workflow.counts.closed }}</span>
    </span>
  </template>
  <span v-else class="none">{{ t.workflow.features.noTickets }}</span>
</template>

<style scoped>
/* Geschlossen in Nebelgrau, blockiert schraffiert: keine Statusfarbe für Tickets. */
.bar {
  display: flex;
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.bar > span {
  height: 100%;
}

.bar .done {
  background: var(--muted);
}

.bar .stuck {
  background: repeating-linear-gradient(135deg, var(--muted) 0 2px, transparent 2px 4px);
}

.counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.count-group,
.counts .blocked {
  white-space: nowrap;
}

.counts strong {
  color: var(--text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.counts .zero,
.counts .zero strong {
  color: var(--hidden);
}

.counts .blocked .ui-icon {
  width: 12px;
  height: 12px;
  margin-inline-end: 2px;
  vertical-align: -1px;
}

.separator {
  color: var(--hidden);
}

.none {
  color: var(--hidden);
  font-size: var(--text-s);
  text-align: end;
}
</style>
