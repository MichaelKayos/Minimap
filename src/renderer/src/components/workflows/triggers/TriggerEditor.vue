<script setup lang="ts">
import { computed } from 'vue'
import * as v from 'valibot'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { triggerSchema, waitSchema } from '../../../../../shared/workflows/triggers'
import { asObject } from '../../../../../shared/util/as-object'
import TriggerSchedule from './TriggerSchedule.vue'
import TriggerEvent from './TriggerEvent.vue'
import TriggerInputs from './TriggerInputs.vue'
import TriggerOwner from './TriggerOwner.vue'
import { coreEventNames } from '../../../../../shared/contract/events'

const props = defineProps<{ value: unknown; wait?: boolean; settings?: unknown }>()
const emit = defineEmits<{ change: [value: Record<string, unknown> | undefined] }>()
const store = useWorkflowRunsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.triggers)
const raw = computed(() => asObject(props.value))
const kind = computed(() => raw.value['kind'] ?? (props.wait ? 'none' : 'manual'))
const kinds = computed(() =>
  props.wait
    ? (['none', 'timer', 'file', 'ticket', 'feature', 'git', 'event'] as const)
    : (['manual', 'schedule', 'file', 'ticket', 'feature', 'git', 'completion', 'event'] as const)
)
const valid = computed(() => props.value === undefined || v.is(props.wait ? waitSchema : triggerSchema, props.value))
const owned = computed(() => raw.value['owner'] !== undefined)
const path = computed(() => ['ticket', 'feature', 'file'].includes(String(kind.value)))
function patch(fields: Record<string, unknown>) {
  const result: Record<string, unknown> = { kind: kind.value, ...raw.value, ...fields }
  if (result['owner'] === undefined) delete result['owner']
  if (result['where'] === undefined) delete result['where']
  // Ein anderes Ereignis hat eine andere Nutzlast.
  if (result['inputs'] === undefined || 'event' in fields) delete result['inputs']
  emit('change', result)
}
function select(next: string) {
  if (next === 'none') {
    emit('change', undefined)
    return
  }
  const item: Record<string, unknown> = { kind: next }
  if (owned.value) item['owner'] = raw.value['owner']
  if (next === 'schedule') Object.assign(item, { minutes: 60, limit: 3, missed: 'ask' })
  if (next === 'timer') item['minutes'] = 5
  if (next === 'event') item['event'] = coreEventNames[0]
  emit('change', item)
}
</script>
<template>
  <details @toggle="owned && store.loadTriggers()">
    <summary>{{ wait ? l.wait : l.start }}</summary>
    <label class="field"
      ><span class="caption">{{ wait ? l.wait : l.start }}</span>
      <select :value="kind" data-trigger="kind" @change="select(($event.target as HTMLSelectElement).value)">
        <option v-for="name in kinds" :key="name" :value="name">{{ l[name] }}</option>
      </select></label
    >
    <label class="field" v-if="path"
      ><span class="caption">{{ l.path }}</span
      ><input :value="raw['path']" @change="patch({ path: ($event.target as HTMLInputElement).value.trim() })"
    /></label>
    <label class="field" v-if="kind === 'completion'"
      ><span class="caption">{{ l.workflowId }}</span
      ><input
        :value="raw['workflowId']"
        @change="patch({ workflowId: ($event.target as HTMLInputElement).value.trim() })"
    /></label>
    <TriggerSchedule v-if="kind === 'schedule' || kind === 'timer'" :raw="raw" @patch="patch" />
    <TriggerEvent v-if="kind === 'event'" :raw="raw" @patch="patch" />
    <TriggerInputs v-if="kind === 'event' && !wait" :raw="raw" :settings="settings" @patch="patch" />
    <TriggerOwner v-if="!wait" :raw="raw" @patch="patch" />
    <p v-if="!valid" class="error" role="alert">{{ l.invalid }}</p>
  </details>
</template>
