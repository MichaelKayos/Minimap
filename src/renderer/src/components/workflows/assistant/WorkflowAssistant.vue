<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import type { WorkflowHistory } from '../../../../../shared/workflows/edit'
import { qualityFindings } from '../../../../../shared/workflows/assistant'
import type { AssistantResult } from '../../../../../shared/contract/workflow-assistant'
import { useWorkflowAssistantStore } from '../../../stores/workflow-assistant'
import ModalDialog from '../../ui/ModalDialog.vue'
import AssistantProposal from './AssistantProposal.vue'

const props = defineProps<{ history: WorkflowHistory; selectedId: string | undefined; editable: boolean }>()
const emit = defineEmits<{ change: [history: WorkflowHistory]; close: []; focus: [id: string] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.assistant)
const store = useWorkflowAssistantStore()
const instructions = ref('')
const busy = ref(false)
const selected = ref(!!props.selectedId)
const analysis = ref(!props.editable)
const doc = computed(() => props.history.present)
const mode = computed(() => (analysis.value ? 'analysis' : doc.value.nodes.length ? 'edit' : 'draft'))
const issues = computed(() => qualityFindings(doc.value))
const reply = shallowRef<AssistantResult>()
const changes = computed(() => (reply.value && 'changes' in reply.value ? reply.value.changes : undefined))
const notes = computed(() => (reply.value && 'notes' in reply.value ? reply.value.notes : []))
const failure = computed(() => (reply.value && 'reason' in reply.value ? labels.value.errors[reply.value.reason] : ''))
const titleOf = (id: string) => doc.value.nodes.find((n) => n.id === id)?.name || id
async function ask() {
  const text = instructions.value.trim()
  if (!text || busy.value) return
  const definition = doc.value
  busy.value = true
  reply.value = undefined
  const response = await store.ask({
    definition,
    instructions: text,
    mode: mode.value,
    selection: selected.value ? props.selectedId : undefined
  })
  reply.value = doc.value === definition ? response : { reason: 'cancelled' }
  busy.value = false
}
function finish(id: string, next?: WorkflowHistory) {
  if (!changes.value) return
  if (next && props.editable) emit('change', next)
  reply.value = { changes: changes.value.filter((proposal) => proposal.id !== id) }
}
</script>
<template>
  <ModalDialog
    class="modal-dialog form-dialog assistant"
    return-focus
    :busy="busy"
    :aria-label="labels.title"
    @close="emit('close')"
  >
    <header class="dialog-heading"><h1>{{ labels.title }}</h1></header>
    <div class="content">
      <strong>{{ labels.local }}</strong>
      <p v-if="!issues.length" class="hint">{{ labels.ok }}</p>
      <button
        v-for="issue in issues"
        :key="issue.code + issue.id"
        type="button"
        class="button quiet"
        @click="emit('focus', issue.id)"
      >
        {{ titleOf(issue.id) }} · {{ labels.issues[issue.code] }}
      </button>
      <form @submit.prevent="ask">
        <label class="field"
          ><span class="caption">{{ labels.action }}</span>
          <select v-model="analysis" name="mode" :disabled="busy">
            <option v-if="editable" :value="false">{{ doc.nodes.length ? labels.edit : labels.draft }}</option>
            <option :value="true">{{ labels.analysis }}</option>
          </select></label
        >
        <label v-if="selectedId" class="check-toggle"
          ><input type="checkbox" v-model="selected" :disabled="busy" />{{ labels.selection }} ·
          {{ titleOf(selectedId) }}</label
        >
        <label class="field"
          ><span class="caption">{{ labels.instructions }}</span>
          <textarea rows="4" v-model="instructions" :disabled="busy" maxlength="8000" required autofocus />
        </label>
        <p class="hint">{{ labels.disclosure }}</p>
        <button class="button primary" type="submit" :disabled="busy || !instructions.trim()">
          {{ busy ? labels.waiting : labels.submit }}
        </button>
      </form>
      <p v-if="failure" class="error" role="alert">{{ failure }}</p>
      <p v-for="(note, index) in notes" :key="index">{{ note }}</p>
      <strong v-if="changes">{{ changes.length ? labels.changes : labels.done }}</strong>
      <AssistantProposal
        v-for="suggestion in changes"
        :key="suggestion.id"
        :history="history"
        :suggestion="suggestion"
        @apply="finish(suggestion.id, $event)"
        @discard="finish(suggestion.id)"
      />
    </div>
    <footer class="dialog-actions">
      <button type="button" class="button" :disabled="busy" @click="emit('close')">
        {{ t.workflows.canvas.close }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.assistant {
  width: min(610px, calc(100vw - 32px));
}
.content {
  padding: 16px;
  max-height: calc(100vh - 200px);
  overflow: auto;
  overflow-wrap: anywhere;
}
.content,
form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
form {
  padding-block: 12px;
  border-top: 1px solid var(--line);
}
.button {
  white-space: normal;
  height: auto;
  flex-shrink: 0;
}
form button {
  align-self: flex-end;
}
textarea {
  resize: vertical;
  min-height: 90px;
}
</style>
