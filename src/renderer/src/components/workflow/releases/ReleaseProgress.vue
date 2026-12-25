<script setup lang="ts">
/**
 * Der Fortschritt eines Releases oder eines Eintrags: ein Balken und dasselbe als Wort, mit den verworfenen (D12),
 * darunter, was läuft, dich braucht und blockiert ist (UC4). Veröffentlicht steht nur die feste Zahl der ausgelieferten
 * Tickets da, ohne Balken und Zustände (D30).
 */
import { computed } from 'vue'
import type { ShippedProgress, TicketProgress } from '../../../../../shared/releases/scope'
import { progressText, type ScopeStates as States } from '../../../workflow/releases-view'
import ProgressBar from './ProgressBar.vue'
import ScopeStates from './ScopeStates.vue'

const props = defineProps<{
  progress: TicketProgress | ShippedProgress
  /** Was ohne zählbare Tickets da steht. */
  empty: string
  /** Fehlt, wo nur der Fortschritt zählt, etwa in der Liste der abgeschlossenen. */
  states?: States
}>()

const counted = computed(() => ('shipped' in props.progress ? undefined : props.progress))
const words = computed(() => progressText(props.progress, props.empty))
const none = computed(() => !('shipped' in props.progress ? props.progress.shipped : props.progress.total))
</script>

<template>
  <div class="release-progress">
    <ProgressBar v-if="counted?.total" :done="counted.done" :total="counted.total" />
    <span class="words" :class="{ none }">{{ words }}</span>
    <ScopeStates v-if="counted && states" :states="states" />
  </div>
</template>

<style scoped>
.release-progress {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.words {
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
  text-wrap: balance;
}

.words.none {
  color: var(--muted);
}
</style>
