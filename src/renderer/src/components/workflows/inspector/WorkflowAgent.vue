<script setup lang="ts">
import { computed, onMounted, shallowRef, useId, watch } from 'vue'
import { safeParse } from 'valibot'
import { api } from '../../../app/api'
import { useMessages } from '../../../composables/use-i18n'
import { providerName } from '../../../sessions/session-identity'
import { sameTarget } from '../../../../../shared/provider-settings'
import { providerTarget, type ProviderTarget } from '../../../../../shared/sessions/provider-target'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'
import { promptAgent } from '../../../../../shared/workflows/prompt-agent'
import { setting } from '../../../workflows/forms'

/** Womit ein Auftrag startet (workflows/82): Anbieter, Modelle und Aufwand kommen aus dem Register, nicht von hier. */
const props = defineProps<{
  doc: WorkflowDefinition
  node?: WorkflowNode | undefined
  /** Vorgaben eines Agentenprofils, wo weder Schritt noch Workflow etwas sagen. */
  defaults: { model: string; effort: string }
}>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const listId = useId()
const targets = shallowRef<ProviderTarget[]>([])
const models = shallowRef<{ id: string; efforts: string[] }[]>([])
const config = computed(() => (props.node ? props.node.settings : props.doc.settings))
const choosable = computed(() => props.node?.kind !== 'agent')

function read(value: unknown) {
  const parsed = safeParse(providerTarget, value)
  return parsed.success ? parsed.output : undefined
}
const own = computed(() => read(config.value?.['provider']))
const inherited = computed(() => (props.node ? read(props.doc.settings?.['provider']) : undefined))
const agent = computed(() => promptAgent(props.doc, props.node ?? {}))
const key = (target: ProviderTarget | undefined) => (target ? target.kind + ':' + target.instanceId : '')
const name = ({ instanceId, kind }: ProviderTarget) =>
  providerName(instanceId, t.value.providerSettings) + ' · ' + t.value.providerSettings[kind]
/** Ein gewählter Anbieter, der gerade nicht starten kann, bleibt sichtbar. */
const choices = computed(() => {
  const { value } = own
  return value && !targets.value.some((target) => sameTarget(target, value)) ? [value, ...targets.value] : targets.value
})
/** Was gilt, wenn der Schritt nichts sagt; ein eigener Anbieter erbt weder Modell noch Aufwand. */
const base = (field: 'model' | 'effort') =>
  own.value && props.node ? '' : (props.node && setting(props.doc.settings, field)) || props.defaults[field]
const efforts = computed(() => {
  const model = agent.value?.model
  const known = models.value.filter(({ id }) => !model || id === model).flatMap((item) => item.efforts)
  const current = setting(config.value, 'effort')
  return [...new Set([...(known.length ? known : ['low', 'medium', 'high']), ...(current ? [current] : [])])]
})
const effortNames = computed<Record<string, string>>(() => labels.value.choices)
const effortName = (value: string) => effortNames.value[value] ?? value
const state = (field: string) => (setting(config.value, field) ? labels.value.local : labels.value.inherit)

onMounted(async () => {
  if (choosable.value) targets.value = await api.workflowRuns.agents().catch(() => [])
})
watch(
  () => key(agent.value?.provider),
  async (_, __, cleanup) => {
    let active = true
    cleanup(() => (active = false))
    models.value = []
    const target = agent.value?.provider
    if (!target) return
    const offer = await api.providers.offer({ ...target }).catch(() => undefined)
    if (active && offer && 'value' in offer) models.value = offer.value.options.models
  },
  { immediate: true }
)
function choose(event: Event) {
  const { value } = event.target as HTMLSelectElement
  const target = choices.value.find((item) => key(item) === value)
  // Modell und Aufwand gehören zum bisherigen Anbieter.
  const provider = target && { instanceId: target.instanceId, kind: target.kind }
  emit('patch', { provider, model: undefined, effort: undefined })
}
function update(field: 'model' | 'effort', event: Event) {
  emit('patch', { [field]: (event.target as HTMLInputElement | HTMLSelectElement).value.trim() || undefined })
}
</script>
<template>
  <label v-if="choosable" class="field">
    <span class="caption">{{ labels.provider }} · {{ own ? labels.local : labels.inherit }}</span>
    <select name="provider" :value="key(own)" @change="choose">
      <option value="">{{ labels.inherit }} · {{ inherited ? name(inherited) : labels.default }}</option>
      <option v-for="item in choices" :key="key(item)" :value="key(item)">{{ name(item) }}</option>
    </select>
  </label>
  <label class="field">
    <span class="caption">{{ labels.model }} · {{ state('model') }}</span>
    <input
      name="model"
      :list="listId"
      :value="setting(config, 'model')"
      :placeholder="base('model') || labels.default"
      @change="update('model', $event)"
    />
    <datalist :id="listId"><option v-for="model in models" :key="model.id" :value="model.id" /></datalist>
  </label>
  <label class="field">
    <span class="caption">{{ labels.effort }} · {{ state('effort') }}</span>
    <select name="effort" :value="setting(config, 'effort')" @change="update('effort', $event)">
      <option value="">
        {{ labels.inherit }} · {{ base('effort') ? effortName(base('effort')) : labels.default }}
      </option>
      <option v-for="value in efforts" :key="value" :value="value">{{ effortName(value) }}</option>
    </select>
  </label>
</template>
