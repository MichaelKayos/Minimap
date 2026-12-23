<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import type { ProviderTarget } from '../../../../shared/sessions/provider-target'
import type { TemplateAgent } from '../../../../shared/workflow/template-agent'
import { sameTarget } from '../../../../shared/provider-settings'

const props = defineProps<{ value?: TemplateAgent | undefined }>()
const emit = defineEmits<{ change: [value: TemplateAgent | undefined] }>()
const t = useMessages()
const words = computed(() => t.value.providerSettings)
const list = shallowRef<ProviderTarget[]>([])
const models = shallowRef<{ id: string; efforts: string[] }[]>([])
const target = computed(() => (props.value && props.value.mode !== 'portable' ? props.value.target : undefined))
const config = computed(() => (props.value?.mode === 'configured' ? props.value : undefined))
const modeLabel = computed(() => (props.value ? words.value[props.value.mode] : words.value.unset))
const modelValue = computed(() => config.value?.model ?? '')
const effortValue = computed(() => config.value?.effort ?? '')
const summary = computed(() =>
  config.value
    ? [config.value.model, config.value.effort || t.value.sessionDialogs.newSession.standardShort].join(' · ')
    : ''
)
function chooseEffort(event: Event) {
  const current = offered.value
  if (current) configure(current.id, (event.target as HTMLSelectElement).value || null)
}
const offered = computed(() => models.value.find((model) => model.id === config.value?.model))
const portable = ['read-only', 'native', 'terminal'] as const
const selection = computed({
  get() {
    if (!props.value) return ''
    if (props.value.mode === 'portable') return props.value.requires.join(',')
    return String(list.value.findIndex((item) => sameTarget(item, target.value!)))
  },
  set(next: string) {
    if (next === '') return emit('change', undefined)
    const requirement = portable.find((item) => item === next)
    if (requirement) return emit('change', { mode: 'portable', requires: [requirement] })
    const chosen = list.value[Number(next)]
    if (chosen) emit('change', { mode: 'bound', target: { ...chosen } })
  }
})
onMounted(async () => {
  list.value = await api.providers.targets().catch(() => [])
})
let generation = 0
watch(selection, () => {
  generation++
  models.value = []
})
async function load() {
  const selected = target.value
  if (!selected) return
  const request = ++generation
  const reply = await api.providers.offer({ ...selected }).catch(() => ({ reason: 'unavailable' as const }))
  if (request !== generation || selected !== target.value) return
  models.value = 'value' in reply ? reply.value.options.models : []
}
function configure(model: string, effort: string | null = null) {
  const selected = target.value
  if (!selected) return
  if (!model) return emit('change', { mode: 'bound', target: { ...selected } })
  emit('change', {
    mode: 'configured',
    target: { ...selected },
    model,
    effort,
    profile: selected.kind === 'native' ? 'read-only' : 'default'
  })
}
</script>
<template>
  <details>
    <summary>{{ words.template }} · {{ modeLabel }}</summary>
    <label class="field">
      <span class="caption">{{ words.template }}</span>
      <select class="agent-target" v-model="selection">
        <option value="">{{ words.unset }}</option>
        <option value="terminal">{{ words.portable }} · {{ words.terminal }}</option>
        <option value="native">{{ words.portable }} · {{ words.native }}</option>
        <option value="read-only">{{ words.portable }} · {{ t.nativeOptions.profiles['read-only'] }}</option>
        <option v-for="(item, index) in list" :key="index" :value="String(index)">
          {{ item.instanceId }} · {{ words[item.kind] }}
        </option>
      </select>
    </label>
    <div v-if="target" class="configuration">
      <button type="button" class="button" @click="load">{{ t.nativeOptions.selection }}</button>
      <label v-if="models.length" class="field">
        <span class="caption">{{ t.nativeOptions.model }}</span>
        <select :value="modelValue" @change="configure(($event.target as HTMLSelectElement).value)">
          <option value="">{{ words.bound }}</option>
          <option v-for="model in models" :key="model.id" :value="model.id">{{ model.id }}</option>
        </select>
      </label>
      <label v-if="offered" class="field">
        <span class="caption">{{ t.nativeOptions.effort }}</span>
        <select :value="effortValue" @change="chooseEffort">
          <option value="">{{ t.sessionDialogs.newSession.standardShort }}</option>
          <option v-for="effort in offered.efforts" :key="effort">{{ effort }}</option>
        </select>
      </label>
      <small v-if="summary">{{ summary }}</small>
    </div>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
}
.field {
  margin-top: 8px;
}
.configuration {
  display: flex;
  align-items: end;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}
</style>
