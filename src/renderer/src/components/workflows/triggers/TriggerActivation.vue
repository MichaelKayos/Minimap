<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { useMessages } from '../../../composables/use-i18n'
import type { WorkflowDefinition } from '../../../../../shared/workflows/model'
import { triggerOf } from '../../../../../shared/workflows/triggers'
import { activationLine } from '../../../workflows/autopilots/lines'
import { grantsOf, missingCalls } from '../../../workflows/called-grants'
import ModalDialog from '../../ui/ModalDialog.vue'
import RunRights from '../monitor/RunRights.vue'
import MissedOccurrences from './MissedOccurrences.vue'

const props = defineProps<{ definition: WorkflowDefinition; disabled: boolean; file: string }>()
const store = useWorkflowRunsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.triggers)
const visible = ref(false)
const checked = ref<string[]>([])
const called = ref<Record<string, string[]>>({})
const trigger = computed(() => triggerOf(props.definition))
const current = computed(() => store.automation?.entries.find((row) => row.id === props.definition.id))
const automatic = computed(() => (trigger.value?.kind === 'manual' ? undefined : trigger.value))
const activeDialog = computed(() => (visible.value ? automatic.value : undefined))
const status = computed(() => {
  const row = current.value
  return row ? activationLine(row, l.value) : l.value.disabled
})
const owner = computed(() => automatic.value?.owner || l.value.personal)
const missed = computed(() => current.value?.missed && current.value.file === props.file && !props.disabled)
const nextDate = computed(() => (current.value?.next ? new Date(current.value.next).toLocaleString() : ''))
const blocked = computed(
  () =>
    props.disabled ||
    store.busy ||
    !store.plan ||
    store.plan.file !== props.file ||
    store.plan.permissions.some((p) => !checked.value.includes(p.key)) ||
    missingCalls(store.calls, called.value)
)
const detail = computed(() => {
  const value = trigger.value
  if (!value) return ''
  if ('path' in value) return value.path
  if (value.kind === 'completion') return value.workflowId
  if (value.kind === 'event') return value.event
  if (value.kind === 'schedule') return value.minutes + ' ' + l.value.minutes + ' · ' + l.value[value.missed]
  return ''
})
async function show() {
  checked.value = []
  called.value = {}
  visible.value = true
  if (props.definition.version) await store.preview(props.definition.id, props.definition.version, props.file)
  await store.loadTriggers()
}
async function activate() {
  if (!store.plan || blocked.value) return
  const calls = grantsOf(store.calls, called.value)
  if (await store.configure({ plan: store.plan, keys: [...checked.value], calls, values: {} })) visible.value = false
}
onMounted(() => {
  if (trigger.value?.kind !== 'manual') void store.loadTriggers()
})
</script>
<template>
  <button v-if="automatic" type="button" class="button" data-action="activate" :disabled="disabled" @click="show">
    {{ l.title }} · {{ status }}
  </button>
  <ModalDialog
    v-if="activeDialog"
    class="modal-dialog form-dialog automation"
    aria-labelledby="activation-title"
    return-focus
    :busy="store.busy"
    @close="visible = false"
  >
    <header class="dialog-heading">
      <h1 id="activation-title">{{ l.title }} · {{ definition.name }} · {{ definition.version }}</h1>
    </header>
    <div class="content">
      <strong>{{ l[activeDialog.kind] }} {{ detail }}</strong>
      <span>{{ owner }}</span>
      <p class="hint">{{ l.hint }}</p>
      <section v-if="current" class="existing">
        <strong>{{ current.version }} · {{ status }}</strong>
        <button
          class="button quiet"
          type="button"
          :disabled="store.busy"
          @click="store.configure({ file: current.file })"
        >
          {{ l.disable }}
        </button>
        <MissedOccurrences v-if="missed" :row="current" :trigger="activeDialog" />
        <p class="hint" v-else-if="nextDate">{{ l.next }} · {{ nextDate }}</p>
      </section>
      <p class="hint">{{ l.change }}</p>
      <RunRights v-model:checked="checked" v-model:called="called" :definition="definition" :calls="store.calls" />
      <p v-if="store.problem" role="alert">{{ t.workflows.monitor.errors[store.problem] }}</p>
    </div>
    <footer class="dialog-actions">
      <button type="button" class="button" :disabled="store.busy" @click="visible = false">
        {{ t.workflows.monitor.close }}
      </button>
      <button type="button" class="button primary" :disabled="blocked" @click="activate">{{ l.activate }}</button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.automation {
  width: min(540px, calc(100vw - 32px));
}
.automation[open],
.content {
  display: flex;
  flex-direction: column;
}
.content {
  padding: 16px;
  gap: 8px;
  overflow: auto;
  overflow-wrap: anywhere;
}
.existing {
  border-block: 1px solid var(--line);
  padding-block: 8px;
}
</style>
