<script setup lang="ts">
/**
 * „n braucht dich“ und „n läuft“ als Status-Chips: Punkt in der Farbe des
 * Status, das Wort steht immer dabei (`FeatureRow.vue`). Ohne beides nichts.
 */
import type { AttentionCounts } from '../../../../shared/workflow/board'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ attention: AttentionCounts }>()

const t = useMessages()
</script>

<template>
  <span v-if="attention.needsYou || attention.running" class="attention">
    <span v-if="attention.needsYou" class="chip status-needs-you">
      <span class="dot" aria-hidden="true"></span>
      <span class="status-word">{{ t.workflow.needsYou.count(attention.needsYou) }}</span>
    </span>
    <span v-if="attention.running" class="chip status-running">
      <span class="dot" aria-hidden="true"></span>
      <span class="status-word">{{ t.workflow.needsYou.running(attention.running) }}</span>
    </span>
  </span>
</template>

<style scoped>
.attention {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 12px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-s);
  white-space: nowrap;
}

.chip .dot {
  width: 7px;
  height: 7px;
  background: var(--status-color);
  border-radius: var(--radius-round);
}

@media (forced-colors: active) {
  .chip .dot {
    border: 1px solid CanvasText;
  }
}
</style>
