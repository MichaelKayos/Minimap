<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { prDefaults, prModes as modes, type PrOptions } from '../../../../shared/autopilot/pr-options'
import type { PrPreview, PrBatch } from '../../../../shared/autopilot/pull-request'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ plan: Extract<PrPreview, { binding: unknown }>; busy: boolean; options?: PrOptions }>()
const emit = defineEmits<{ start: [batch: PrBatch] }>()
const t = useMessages()
const m = computed(() => t.value.autopilot.pr)
const defaults = props.options ?? prDefaults
const mode = ref(defaults.mode)
const maximum = Math.min(defaults.parallel, props.plan.free)
const parallel = ref(Math.max(1, maximum))
const minutes = ref(defaults.startMinutes)
const validBudget = computed(
  () => Number.isInteger(minutes.value) && minutes.value >= 1 && minutes.value <= defaults.startMinutes
)

const selected = ref<string[]>([])
const limit = computed(() => Math.min(mode.value === 'manual' ? 1 : parallel.value, props.plan.free))
const assisted = computed(() => mode.value === 'assisted')
const canStart = computed(
  () => !props.busy && validBudget.value && selected.value.length > 0 && selected.value.length <= limit.value
)
watch([mode, parallel], () => {
  selected.value = []
})
function disabled(path: string, eligible: boolean) {
  return (
    props.busy ||
    assisted.value ||
    !eligible ||
    (!selected.value.includes(path) && selected.value.length >= limit.value)
  )
}
const previewHint = computed(() =>
  assisted.value ? m.value.previewOnly : mode.value === 'review' ? m.value.separation : ''
)
const startLabel = computed(() => (mode.value === 'manual' ? m.value.single : m.value.start))
const candidates = computed(() =>
  props.plan.tickets.map((item) => ({
    ...item,
    detail: item.path === item.title ? '' : item.path,
    status: item.eligible ? '' : m.value.held
  }))
)
function start() {
  if (!canStart.value || assisted.value) return
  const { binding, tickets } = props.plan
  const batch = tickets
    .filter((t) => t.eligible && selected.value.includes(t.path))
    .map(({ path, hash }) => ({ path, hash }))
  if (batch.length !== selected.value.length) return
  emit('start', { binding, tickets: batch, parallel: limit.value, startMinutes: minutes.value })
}
</script>
<template>
  <p>{{ plan.binding.branch }} · {{ plan.binding.head.slice(0, 8) }} · {{ m.free }} {{ plan.free }}</p>
  <label
    >{{ m.mode }} <span v-if="options">{{ m[mode] }}</span
    ><select v-else v-model="mode" :disabled="busy">
      <option v-for="name in modes" :key="name" :value="name">{{ m[name] }}</option>
    </select></label
  >
  <div v-if="!assisted && plan.free" class="budgets">
    <label v-if="mode !== 'manual'"
      >{{ m.parallel }}
      <select :disabled="busy" v-model="parallel">
        <option v-for="n in maximum" :key="n" :value="n">{{ n }}</option>
      </select></label
    >
    <label
      >{{ m.startMinutes }}
      <input type="number" min="1" :max="defaults.startMinutes" v-model.number="minutes" :disabled="busy"
    /></label>
  </div>
  <p v-if="!plan.free">{{ m.capacity }}</p>
  <label v-for="ticket in candidates" :key="ticket.path" class="candidate">
    <input v-model="selected" type="checkbox" :value="ticket.path" :disabled="disabled(ticket.path, ticket.eligible)" />
    <span>{{ ticket.title }}<small>{{ ticket.detail }}</small></span
    ><span>{{ ticket.status }}</span>
  </label>
  <p v-if="previewHint">{{ previewHint }}</p>
  <button v-if="!assisted" class="button" :disabled="!canStart" @click="start">
    {{ startLabel }} ({{ selected.length }})
  </button>
</template>
<style scoped>
.budgets {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 10px 0;
}
.budgets input {
  width: 7em;
}
.candidate {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
small {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
