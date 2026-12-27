<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { optionSummary as summarize } from '../../sessions/new-session-form'
defineProps<{ optionSummary: ReturnType<typeof summarize>; bypass: boolean }>()
const optionsOpen = defineModel<boolean>({ required: true })
const t = useMessages()
const summaryLabels = computed(() => t.value.sessionDialogs.newSession.summaryLabels)
const summaryToggle = computed(() =>
  optionsOpen.value ? t.value.sessionDialogs.newSession.collapse : t.value.sessionDialogs.newSession.change
)
</script>
<template>
  <button
    type="button"
    class="options-summary"
    aria-controls="new-session-options"
    :aria-expanded="optionsOpen"
    @click="optionsOpen = !optionsOpen"
  >
    <span
      v-for="item in optionSummary"
      :key="item.key"
      class="summary-item"
      :class="{ danger: item.key === 'permissionMode' && bypass }"
    >
      <!-- Die Leerzeichen trennen Name und Wahl im Text des Knopfs; im Flex-Layout sind sie unsichtbar. -->
      <span class="caption">{{ summaryLabels[item.key] }}</span> <span class="summary-value">{{ item.value }}</span
      >{{ ' ' }}</span
    >
    <span class="summary-toggle">{{ summaryToggle }}</span>
  </button>
</template>
<style scoped>
/* Die eingeklappte Wahl: eine Zeile, die sich wie ein Feld liest und aufklappt. */
.options-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 18px;
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.options-summary:hover {
  border-color: var(--line-hover);
}

.options-summary:focus-visible {
  outline-offset: 1px;
}

/* Je Einstellung Name und Wahl nebeneinander: „Modell Standard“. */
.summary-item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.summary-item.danger .summary-value {
  color: var(--red);
  font-weight: 600;
}

.summary-toggle {
  margin-left: auto;
  color: var(--accent);
  font-size: var(--text-s);
}
</style>
