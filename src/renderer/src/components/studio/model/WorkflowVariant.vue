<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { replaceWorkflow, type WorkflowHistory } from '../../../../../shared/workflows/edit'
import type { validateWorkflow } from '../../../../../shared/workflows/validation'
import type { workflowChanges } from '../../../../../shared/studio/ecs-workflow'
import { useMessages } from '../../../composables/use-i18n'
import { useModelWorkflowMessages } from '../../../composables/use-model-workflow-messages'
import { workflowFile } from '../../../../../shared/workflows/autopilots/library'

const props = defineProps<{
  busy: boolean
  example: boolean
  changes: ReturnType<typeof workflowChanges>
  findings: ReturnType<typeof validateWorkflow>['findings']
}>()
const history = defineModel<WorkflowHistory>('history', { required: true })
const emit = defineEmits<{ create: [file: string]; save: []; publish: [version: string]; discard: [] }>()
const t = useModelWorkflowMessages()
const messages = useMessages()
const name = ref(history.value.present.name)
const target = ref('')
const version = ref('')
const filename = computed(() => workflowFile(target.value))
const pending = computed(() => !!name.value.trim() && name.value.trim() !== history.value.present.name)
const dirty = computed(() => props.changes.length > 0)
const editable = computed(() => !props.example && !history.value.present.version)
const publishable = computed(
  () => !pending.value && !dirty.value && !props.findings.length && /^\S+$/.test(version.value.trim())
)
watch(
  () => history.value.present.name,
  (value) => {
    name.value = value
  }
)
function rename() {
  const next = replaceWorkflow(history.value, { ...history.value.present, name: name.value.trim() })
  if (!('reason' in next)) history.value = next
}
</script>
<template>
  <fieldset :disabled="busy">
    <div v-if="editable" class="row">
      <label>{{ t.name }} <input v-model="name" name="workflow-name" /></label>
      <button type="button" class="button" :disabled="!pending" @click="rename">{{ t.apply }}</button>
      <button class="button" type="button" :disabled="!dirty || pending" @click="emit('save')">{{ t.save }}</button>
      <button class="button quiet" type="button" :disabled="!dirty" @click="emit('discard')">{{ t.discard }}</button>
    </div>
    <p v-else-if="!example">{{ t.immutable }}</p>
    <div v-if="dirty" role="status">
      <strong>{{ t.dirty }}</strong>
      <ul>
        <li v-for="change in changes" :key="change.id">{{ t[change.kind] }} · {{ change.id }}</li>
      </ul>
    </div>
    <details v-if="editable">
      <summary>{{ t.publish }}</summary>
      <p>{{ t.hint }}</p>
      <ul v-if="findings.length">
        <li v-for="issue in findings" :key="issue.elementId + ':' + issue.code">
          {{ messages.workflows.canvas.findings[issue.code] }} · {{ issue.elementId }}
        </li>
      </ul>
      <div class="row">
        <label>{{ t.version }} <input v-model="version" name="workflow-version" /></label>
        <button type="button" class="button" :disabled="!publishable" @click="emit('publish', version.trim())">
          {{ t.publish }}
        </button>
      </div>
    </details>
    <details>
      <summary>{{ t.variant }}</summary>
      <div class="row">
        <label>{{ t.filename }} <input v-model="target" name="workflow-file" /></label>
        <button
          class="button"
          type="button"
          :disabled="!filename || dirty || pending"
          @click="filename && emit('create', filename)"
        >
          {{ t.create }}
        </button>
      </div>
    </details>
  </fieldset>
</template>
<style scoped>
fieldset {
  min-width: 0;
  padding: 0;
  border: 0;
  margin: 0;
  display: grid;
  gap: 8px;
}
summary {
  cursor: pointer;
  color: var(--text);
  font-weight: 500;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-block: 6px;
}
label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
input {
  min-width: 0;
  padding: 6px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
ul {
  max-height: 8rem;
  overflow: auto;
  margin-block: 6px;
  overflow-wrap: anywhere;
}
</style>
