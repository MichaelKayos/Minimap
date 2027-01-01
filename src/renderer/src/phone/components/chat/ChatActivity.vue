<script setup lang="ts">
/**
 * Die eine Statuszeile am Ende des Verlaufs, vom Senden bis zum Ende des Laufs: wo deine Nachricht gerade ist, oder woran
 * der Agent zuletzt arbeitet und wie lange schon (remote-control/217, 358).
 */
import { computed, ref, watch } from 'vue'
import { toolLabel } from '../../../sessions/reading'
import type { HistoryEntry } from '../../../../../shared/session'
import { runTime } from '../../chat/chat-rows'
import { LONG_MS, useElapsed } from '../../composables/use-elapsed'
import { useRemoteText } from '../../composables/use-remote-text'
import { useStep } from '../../composables/use-step'
import ActivityLine from './ActivityLine.vue'

const props = defineProps<{
  /** `working`: Der Agent arbeitet, und es gibt etwas von ihm zu sehen. */
  step: 'sending' | 'offline' | 'starting' | 'thinking' | 'working'
  /** Wo deine Nachricht ist, solange sie noch nicht im Verlauf steht, auch neben einem laufenden Auftrag. */
  sending: 'sending' | 'offline' | 'starting' | undefined
  /** Der letzte Eintrag des Verlaufs; ein Werkzeug steht hier mit seinem Ziel. */
  last: HistoryEntry | undefined
  /** So lange lief der Auftrag beim letzten Stand; fehlt, wenn sein Beginn unbekannt ist. */
  runMs: number | undefined
}>()
const t = useRemoteText()
const { step, since } = useStep(
  () => props.step,
  (next) => next === 'working'
)
const works = computed(() => step.value === 'working')
const runs = computed(() => works.value || step.value === 'thinking')
const tool = computed(() => (works.value && props.last?.kind === 'tool' ? props.last : undefined))
const words = computed(() => {
  if (tool.value) return toolLabel(tool.value.name)
  return step.value === 'working' ? t.value.working : t.value.steps[step.value]
})
const mounted = performance.now()
/** Wann der Auftrag begann. */
const began = ref<number>()
watch(
  () => props.runMs,
  (ms) => (began.value = ms === undefined ? undefined : performance.now() - ms),
  { immediate: true }
)
/** Die Arbeit zählt ab dem Beginn des Auftrags, jeder Schritt davor für sich. */
const elapsed = useElapsed(() => {
  if (works.value) return began.value
  return since.value ?? (step.value === 'thinking' ? began.value : undefined) ?? mounted
})
const time = computed(() => {
  const ms = elapsed.value
  return ms !== undefined && (works.value || ms >= LONG_MS) ? runTime(ms) : undefined
})
/** Neben der Arbeit, wo deine nächste Nachricht ist. */
const beside = computed(() => {
  if (!runs.value || !props.sending) return undefined
  const words = { sending: t.value.steps.sending, offline: t.value.disconnected, starting: t.value.steps.received }
  return words[props.sending]
})
</script>

<template>
  <ActivityLine>
    <template #mark>
      <span class="status-dot" :class="runs ? 'status-running' : 'underway'" aria-hidden="true" />
    </template>
    <span class="doing">{{ words }}<code v-if="tool?.target">{{ tool.target }}</code></span>
    <template #end>
      <span v-if="beside" class="beside">{{ beside }}</span>
      <span v-if="time" class="time">{{ time }}</span>
    </template>
  </ActivityLine>
</template>

<style scoped>
.status-dot {
  flex: none;
}

.underway {
  box-sizing: border-box;
  background: none;
  border: 2px solid currentcolor;
}

.beside {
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
