<script setup lang="ts">
import { computed, toRef } from 'vue'
import { contextParts, selectedModel } from '../../../../shared/sessions/native-context-usage'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useContextView } from '../../composables/use-context-view'
import { useMessages } from '../../composables/use-i18n'
import { formatTime } from '../../util/format'
import type { Draft } from '../../stores/native-chat'

const props = defineProps<{ snapshot: NativeSnapshot; draft: Pick<Draft, 'options'> }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const m = computed(() => t.value.measure)
const { view, percent, format } = useContextView(
  toRef(() => props.snapshot),
  toRef(() => props.draft)
)
const counts = computed(() => {
  const { used, limit, free } = view.value
  if (used === undefined || limit === undefined) return m.value.states.unknown
  const tokens = m.value.tokens(format(used), format(limit))
  return free === undefined ? tokens : tokens + ' · ' + m.value.free(format(free))
})
const model = computed(() =>
  view.value.state === 'unknown'
    ? selectedModel(props.snapshot, props.draft.options?.model)
    : props.snapshot.contextUsage?.model
)
const parts = computed(() =>
  contextParts.map((part) => {
    const value = view.value.parts[part]
    return { part, label: m.value.part[part], value: value === undefined ? m.value.states.unknown : format(value) }
  })
)
</script>

<template>
  <div class="usage">
    <div class="caption"><span>{{ t.usage }}</span><b>{{ percent ?? '—' }}</b></div>
    <meter
      v-if="view.fraction !== undefined"
      :aria-label="t.usage"
      min="0"
      :max="view.limit"
      :value="Math.min(view.used ?? 0, view.limit ?? 0)"
      :aria-valuetext="counts"
    />
    <small>{{ counts }}</small>
    <p v-if="view.level" role="status" class="hint" :data-level="view.level">
      {{ m.hints[view.level] }}
    </p>
    <dl class="measure">
      <dt>{{ m.origin }}</dt>
      <dd class="origin">{{ m.states[view.state] }}</dd>
      <dt>{{ t.model }}</dt>
      <dd dir="auto">{{ model ?? t.unknown }}</dd>
      <template v-if="view.state !== 'unknown'">
        <dt>{{ m.measuredAt }}</dt>
        <dd class="measured-at">
          {{ view.measuredAt === undefined ? m.states.unknown : formatTime(view.measuredAt) }}
        </dd>
      </template>
    </dl>
    <dl class="parts" :aria-label="m.parts">
      <template v-for="item in parts" :key="item.part">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </template>
    </dl>
  </div>
</template>

<style scoped>
.usage {
  display: grid;
  gap: 6px;
  margin: 6px 0 12px;
  border-bottom: 1px solid var(--composer-edge);
  padding-bottom: 12px;
}
small,
.caption,
dt {
  color: var(--composer-label);
  font-size: var(--text-s);
  font-weight: 400;
}
.caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
b {
  font-variant-numeric: tabular-nums;
  color: var(--text);
}
meter {
  width: 100%;
  background: var(--composer-edge);
}
meter::-webkit-meter-bar {
  background: var(--composer-edge);
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 39%) minmax(0, 1fr);
  gap: 4px 10px;
  margin: 4px 0 0;
  font-size: var(--text-m);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.hint {
  margin: 0;
  font-size: var(--text-s);
}
.hint[data-level='2'] {
  color: var(--amber);
}
.hint[data-level='3'] {
  color: var(--red);
  font-weight: 600;
}
</style>
