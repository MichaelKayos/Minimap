<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { WorkflowHistory } from '../../../../../shared/workflows/edit'
import type { WorkflowDocument, WorkflowListing, LibraryProblem } from '../../../../../shared/contract/workflows'
import { api } from '../../../app/api'
import { useStudioModelStore } from '../../../stores/studio-model'
import { useMessages } from '../../../composables/use-i18n'
import { useModelWorkflowMessages } from '../../../composables/use-model-workflow-messages'
import { libraryTemplates, libraryError } from '../../../workflows/library'
import WorkflowCanvas from '../../workflows/WorkflowCanvas.vue'
import WorkflowObjects from './WorkflowObjects.vue'
import WorkflowVariant from './WorkflowVariant.vue'
import { workflowChanges } from '../../../../../shared/studio/ecs-workflow'
import { validateWorkflow } from '../../../../../shared/workflows/validation'

const props = defineProps<{ environment?: string | undefined }>()
const studio = useStudioModelStore()
const messages = useMessages()
const labels = computed(() => messages.value.workflows.library)
const t = useModelWorkflowMessages()
const entries = shallowRef<WorkflowListing['items']>([])
const document = shallowRef<WorkflowDocument>()
const history = shallowRef<WorkflowHistory>()
const canvas = ref<InstanceType<typeof WorkflowCanvas>>()
const selected = ref<string>()
const file = ref('')
const busy = ref(false)
const notice = ref('')
let generation = 0
const changes = computed(() =>
  document.value && history.value ? workflowChanges(document.value.definition, history.value.present) : []
)
const dirty = computed(() => changes.value.length > 0)
const emit = defineEmits<{ state: [value: { dirty: boolean; busy: boolean }] }>()
watch([dirty, busy], ([changed, waiting]) => emit('state', { dirty: changed, busy: waiting }), { immediate: true })
const editable = computed(
  () => !!props.environment && !!document.value && !document.value.definition.version && !busy.value
)
const findings = computed(() =>
  history.value ? validateWorkflow(history.value.present).findings.filter((issue) => issue.severity === 'error') : []
)

function adopt(doc?: WorkflowDocument) {
  const definition = doc?.definition ?? libraryTemplates(labels.value)[0]
  document.value = doc
  selected.value = undefined
  if (definition) history.value = { past: [], future: [], present: definition }
}

async function refresh(token: number) {
  try {
    const listing = await api.workflows.list()
    if (token === generation && !('reason' in listing)) entries.value = listing.items
  } catch {
    if (token === generation) notice.value += ' · ' + t.value.unavailable
  }
}
async function request(action: () => Promise<WorkflowDocument | WorkflowListing | LibraryProblem>, success?: string) {
  if (!props.environment || busy.value) return
  const token = generation
  busy.value = true
  notice.value = ''
  try {
    const result = await action()
    if (token !== generation) return
    if ('reason' in result) notice.value = libraryError(result, labels.value)
    else if ('items' in result) entries.value = result.items
    else {
      adopt(result)
      file.value = result.file
      if (success) {
        notice.value = success
        await refresh(token)
      }
    }
  } catch {
    if (token === generation) notice.value = t.value.unavailable
  } finally {
    if (token === generation) busy.value = false
  }
}

watch(
  () => props.environment,
  () => {
    generation++
    entries.value = []
    busy.value = false
    file.value = ''
    notice.value = ''
    adopt()
    if (props.environment) void request(() => api.workflows.list())
  },
  { immediate: true }
)

function open() {
  if (dirty.value || busy.value) return
  if (file.value) void request(() => api.workflows.open({ file: file.value }))
  else adopt()
}
function create(next: string) {
  if (!history.value || dirty.value) return
  const doc = document.value
  const definition = history.value.present
  void request(() => studio.create(next, definition, doc), t.value.saved)
}
function save() {
  const doc = document.value
  const definition = history.value?.present
  if (!doc || !definition || !editable.value || !dirty.value) return
  void request(() => studio.save(doc, definition), t.value.saved)
}
function publish(version: string) {
  const doc = document.value
  if (!doc || !editable.value || dirty.value || findings.value.length || !/^\S+$/.test(version)) return
  void request(() => studio.publish(doc, version), t.value.published)
}
</script>
<template>
  <section class="workflow-model" :aria-label="t.title">
    <div v-if="environment" class="controls">
      <select v-model="file" :aria-label="t.choose" :disabled="busy || dirty">
        <option value="">{{ t.showExample }}</option>
        <option v-for="entry in entries" :key="entry.file" :value="entry.file" :disabled="entry.archived">
          {{ entry.name }} · {{ entry.version ?? t.draft }} · {{ entry.file }}
        </option>
      </select>
      <button class="button" type="button" :disabled="busy || dirty" @click="open">{{ t.open }}</button>
    </div>
    <div role="status">{{ notice }}</div>
    <template v-if="history">
      <strong>{{ history.present.name }} · {{ document ? (history.present.version ?? t.draft) : t.example }}</strong>
      <WorkflowVariant
        v-if="environment"
        :key="[environment, document?.file, document?.revision].join(':')"
        :busy="busy"
        :example="!document"
        :changes="changes"
        :findings="findings"
        v-model:history="history"
        @create="create"
        @save="save"
        @publish="publish"
        @discard="adopt(document)"
      />
      <div class="diagram">
        <WorkflowCanvas
          :key="document?.file ?? ''"
          ref="canvas"
          v-model:history="history"
          v-model:selected-id="selected"
          :editable="editable"
          @update:history="notice = ''"
        />
      </div>
      <WorkflowObjects
        :environment="environment"
        :definition="history.present"
        :selected="selected"
        :revision="document?.revision ?? ''"
        @locate="canvas?.focusElement($event)"
      />
    </template>
  </section>
</template>
<style scoped>
.workflow-model {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
select {
  max-width: 100%;
  padding: 6px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
.diagram {
  display: flex;
  min-width: 0;
  height: clamp(340px, 50vh, 640px);
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
[role='status']:empty {
  display: none;
}
</style>
