<script setup lang="ts">
/** Dass der Agent arbeitet: woran zuletzt und wie lange schon. Steht am Ende des Verlaufs, solange der Auftrag läuft. */
import { computed, ref, watch } from 'vue'
import { useInterval } from '../../../composables/use-dom-event'
import { toolLabel } from '../../../sessions/reading'
import type { HistoryEntry } from '../../../../../shared/session'
import { runTime } from '../../chat/chat-rows'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{
  /** Der letzte Eintrag des Verlaufs; ein Werkzeug steht hier mit seinem Ziel. */
  last: HistoryEntry | undefined
  /** So lange lief der Auftrag beim letzten Stand; fehlt, wenn sein Beginn unbekannt ist. */
  runMs: number | undefined
}>()
const t = useRemoteText()
const tool = computed(() => (props.last?.kind === 'tool' ? props.last : undefined))
const now = ref(performance.now())
const began = ref<number>()
watch(
  () => props.runMs,
  (ms) => {
    now.value = performance.now()
    began.value = ms === undefined ? undefined : now.value - ms
  },
  { immediate: true }
)
useInterval(
  () => (now.value = performance.now()),
  1000,
  () => began.value !== undefined
)
const time = computed(() => (began.value === undefined ? undefined : runTime(now.value - began.value)))
</script>

<template>
  <p class="activity">
    <span class="status-dot status-running" aria-hidden="true" />
    <span class="doing"
      >{{ tool ? toolLabel(tool.name) : t.working }}<code v-if="tool?.target">{{ tool.target }}</code></span
    >
    <span v-if="time" class="time">{{ time }}</span>
  </p>
</template>

<style scoped>
.activity {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  margin: 14px 0 0;
  color: var(--muted);
  font-size: var(--text-m);
}

.status-dot {
  flex: none;
}

.doing {
  overflow: hidden;
  min-width: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

code {
  margin-left: 8px;
  color: var(--text);
  font-family: var(--mono);
}

.time {
  flex: none;
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
</style>
