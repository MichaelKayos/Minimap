<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import HarnessActivity from './HarnessActivity.vue'
const props = defineProps<{ frozen: boolean; turn: Turn; group: string | undefined; initial?: 'input' | 'output' }>()
const emit = defineEmits<{ freeze: []; clear: [] }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const stages = ['input', 'system', 'activity', 'output'] as const
const stage = ref<(typeof stages)[number]>(
  props.initial ?? (props.group || props.turn.steps.length || props.turn.status !== 'unknown' ? 'activity' : 'system')
)
const visible = ref(false)
const guidance = computed(() => (props.frozen ? c.value.stable : c.value.inspect))
const visibility = computed(() => (visible.value ? c.value.hide : c.value.reveal))
const metrics = computed(() => ({
  input: c.value.references + ' · ' + props.turn.references.length,
  system: props.turn.model || props.turn.provider,
  activity: c.value.tools + ' · ' + props.turn.tools,
  output: c.value[props.turn.status]
}))
const system = computed(() => [
  [c.value.provider, props.turn.provider],
  [c.value.model, props.turn.model],
  [
    c.value.profile,
    Object.entries(messages.value.nativeOptions.profiles).find(([key]) => key === props.turn.profile)?.[1]
  ],
  [c.value.input + ' · ' + c.value.tokens, props.turn.inputTokens],
  [c.value.output + ' · ' + c.value.tokens, props.turn.outputTokens]
])
function choose(item: typeof stage.value) {
  emit('freeze')
  emit('clear')
  stage.value = item
  visible.value = false
}
function reveal() {
  emit('freeze')
  visible.value = !visible.value
}
const content = computed(() => {
  const t = props.turn
  if (stage.value === 'output') return [{ title: '', body: response.value }]
  return [
    { title: c.value.prefix, body: t.prefix },
    { title: '', body: t.prompt },
    { title: c.value.references, body: t.references.join('\n') }
  ].filter((item) => item.body)
})
function metric(value: unknown) {
  return value == null || value === '' ? c.value.unknown : value
}
const response = computed(
  () => props.turn.output || (props.turn.status === 'active' ? c.value.waiting : c.value.unknown)
)
</script>
<template>
  <article>
    <div class="flow">
      <button v-for="(item, index) in stages" :key="item" :aria-pressed="item === stage" @click="choose(item)">
        <b>{{ String(index + 1).padStart(2, '0') }}</b>
        <strong>{{ c[item] }}</strong>
        <span>{{ metrics[item] }}</span>
      </button>
    </div>
    <p>{{ guidance }}</p>
    <p v-if="turn.truncated">{{ c.partial }}</p>
    <div class="heading">
      <h3>{{ c[stage] }}</h3>
      <button v-if="stage !== 'system'" class="button small" @click="reveal">{{ visibility }}</button>
    </div>
    <dl v-if="stage === 'system'">
      <template v-for="[key, value] in system" :key="String(key)">
        <dt>{{ key }}</dt>
        <dd>{{ metric(value) }}</dd>
      </template>
    </dl>
    <p v-else>{{ c.privacy }}</p>
    <HarnessActivity
      v-if="stage === 'activity'"
      :turn="turn"
      :visible="visible"
      :group="group"
      @clear="emit('clear')"
    />
    <template v-else-if="visible">
      <section v-for="part in content" :key="part.title">
        <h4 v-if="part.title">{{ part.title }}</h4>
        <pre>{{ part.body }}</pre>
      </section>
    </template>
  </article>
</template>
<style scoped>
article {
  max-width: 980px;
  overflow-wrap: anywhere;
  line-height: 1.55;
}
p,
dt,
span {
  color: var(--muted);
}

.flow {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.flow button {
  position: relative;
  text-align: left;
  background: none;
  border: 0;
  padding: 0 0 12px;
  color: inherit;
  font: inherit;
  cursor: pointer;
  border-bottom: 2px solid var(--line);
}
.flow button:hover,
.flow button[aria-pressed='true'] {
  border-color: var(--accent);
}
.flow button:not(:last-child)::after {
  content: '';
  position: absolute;
  top: 17px;
  left: 40px;
  width: calc(100% - 30px);
  height: 1px;
  background: var(--line);
}
b {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--line);
  font-variant-numeric: tabular-nums;
}
[aria-pressed='true'] b {
  color: var(--accent);
  border-color: currentColor;
  background: var(--selected);
}
strong {
  display: block;
  font-size: 14px;
  margin-top: 8px;
}
.flow span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  border-bottom: 1px solid var(--line);
}
h3 {
  margin: 12px 0;
  font-size: 16px;
}
dl {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 14px;
}
dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
:deep(pre) {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: inherit;
  padding: 12px 16px;
  background: var(--inset);
  border-left: 2px solid var(--accent);
  user-select: text;
}
@container (max-width:610px) {
  .flow {
    gap: 4px;
  }
  .flow b,
  .flow span,
  .flow button::after {
    display: none;
  }
  .flow strong {
    font-size: 12px;
    margin: 0;
  }
  .flow button {
    padding: 6px 0;
  }
  p {
    margin: 6px 0;
  }
}
</style>
