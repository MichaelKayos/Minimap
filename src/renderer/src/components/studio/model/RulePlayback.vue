<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { simulateWorkflow } from '../../../../../shared/studio/ecs-simulation'
import { useModelRules } from '../../../composables/use-model-rules'

type Snapshot = ReturnType<ReturnType<typeof simulateWorkflow>['read']>
const props = defineProps<{ snapshot: Snapshot; names: Record<string, string> }>()
const emit = defineEmits<{ select: [id: string] }>()
const t = useModelRules()
const frame = ref(0)
const playing = ref(false)
const speed = ref(1)
const entries = computed(() => props.snapshot.trace)
const current = computed(() => entries.value[frame.value])
const last = computed(() => entries.value.length - 1)
function seek(index: number) {
  frame.value = Math.min(last.value, Math.max(index, 0))
  const item = current.value
  if (item && props.names[item.node]) emit('select', item.node)
  if (frame.value === last.value) playing.value = false
}
function toggle() {
  if (playing.value) playing.value = false
  else {
    if (frame.value === last.value) seek(0)
    playing.value = true
  }
}
watch(
  () => props.snapshot,
  () => {
    playing.value = false
    seek(last.value)
  },
  { immediate: true }
)
watch([playing, speed, frame], (_, __, cleanup) => {
  if (!playing.value) return
  const timer = setTimeout(() => seek(frame.value + 1), 1100 / speed.value)
  cleanup(() => clearTimeout(timer))
})
const outcomes = ['attached', 'ambiguous', 'suggested', 'missing', 'passed', 'failed'] as const
const result = computed(() => {
  const item = current.value
  if (!item) return ''
  if (item.kind === 'waiting') return t.value.approval
  if (item.kind === 'answer') return item.data['allowed'] ? t.value.allow : t.value.denied
  const value = item.data[item.kind === 'completed' ? item.node + '.result' : 'result']
  const outcome = outcomes.find((key) => key === value)
  return outcome ? t.value[outcome] : ''
})
</script>
<template>
  <section class="trace" :aria-label="t.trace">
    <div class="controls">
      <button type="button" :disabled="frame === 0" @click="seek(frame - 1)">← {{ t.back }}</button>
      <button type="button" :disabled="last < 1" @click="toggle">{{ playing ? t.pause : t.play }}</button>
      <button type="button" :disabled="frame === last" @click="seek(frame + 1)">{{ t.forward }} →</button>
      <label
        >{{ t.speed }}
        <select v-model="speed">
          <option v-for="n in [0.5, 1, 2]" :key="n" :value="n">{{ n }}×</option>
        </select></label
      >
    </div>
    <input
      type="range"
      min="0"
      :max="last"
      :value="frame"
      :aria-label="t.step"
      @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
    />
    <output v-if="current"
      >{{ frame + 1 }} / {{ last + 1 }} · {{ t[current.kind] }} · {{ names[current.node] || t.preview }}
      {{ result }}</output
    >
  </section>
</template>
<style scoped>
.trace {
  display: grid;
  gap: 8px;
  padding: 12px;
  background: var(--inset);
  border-radius: var(--radius-m);
}
.controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
input {
  width: 100%;
  margin: 0;
}
output {
  font-variant-numeric: tabular-nums;
}
</style>
