<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowsStore } from '../../../stores/workflows'
import { libraryError } from '../../../workflows/library'
import { workflowFile } from '../../../../../shared/workflows/autopilots/library'
import { maxTransferBytes, type ImportSummary, type ImportRequest } from '../../../../../shared/contract/workflows'

const props = defineProps<{ environment: string }>()
const emit = defineEmits<{ imported: [file: string] }>()
const busy = defineModel<boolean>('busy', { required: true })
const store = useWorkflowsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const summary = shallowRef<ImportSummary>()
const mappings = ref<ImportRequest['mappings']>([])
const name = ref('')
const file = computed(() => workflowFile(name.value))
const activated = ref(false)
const error = ref('')
const disabled = computed(
  () =>
    busy.value ||
    !file.value ||
    !summary.value ||
    (summary.value.personal && !activated.value) ||
    mappings.value.some((m) => !m.target.trim())
)
let text = ''
async function read(event: Event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement) || busy.value) return
  const selected = input.files?.[0]
  activated.value = false
  summary.value = undefined
  error.value = ''
  if (!selected) return
  busy.value = true
  try {
    if (selected.size > maxTransferBytes) {
      error.value = libraryError({ reason: 'too-large', entry: selected.name }, l.value)
      return
    }
    text = new TextDecoder('utf-8', { fatal: true }).decode(await selected.arrayBuffer())
    const info = await store.inspect(text)
    if ('reason' in info) {
      error.value = libraryError(info, l.value)
      return
    }
    name.value = info.name
    summary.value = info
    mappings.value = info.requirements.map((r) => ({ ...r, target: '' }))
  } catch {
    error.value = l.value.invalid
  } finally {
    busy.value = false
  }
}
async function submit() {
  if (!file.value || disabled.value) return
  busy.value = true
  try {
    const result = await store.importDraft({
      text,
      file: file.value,
      id: 'workflow-' + crypto.randomUUID(),
      activateFor: activated.value ? props.environment : '',
      mappings: mappings.value.map((m) => ({ ...m }))
    })
    if ('reason' in result) error.value = libraryError(result, l.value)
    else emit('imported', result.file)
  } catch {
    error.value = l.value.failed
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <form @submit.prevent="submit">
    <section class="transfer-body">
      <label class="field"
        ><span class="caption">{{ l.sourceFile }}</span>
        <input type="file" accept=".bpmn,.xml,.json" :disabled="busy" @change="read" />
      </label>
      <template v-if="summary">
        <label class="field"
          ><span class="caption">{{ t.workflows.name }}</span>
          <input v-model="name" required maxlength="200" />
          <small>{{ file || l.invalidName }}</small>
        </label>
        <label v-for="item in mappings" :key="item.kind + item.source" class="field">
          <span class="caption">{{ l[item.kind] }} · {{ item.source }}</span>
          <input v-model.trim="item.target" :placeholder="item.source" required />
        </label>
        <p v-for="call in summary.calls" :key="call.id + call.version" class="hint">
          {{ l.requirements }} · {{ call.id }} · {{ call.version }}
        </p>
        <label v-if="summary.personal"
          ><input v-model="activated" type="checkbox" /> {{ l.activate }} · {{ environment }}</label
        >
        <p class="hint">{{ l.safe }}</p>
      </template>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </section>
    <footer class="dialog-actions">
      <button type="submit" class="button primary" :disabled="disabled">{{ t.workflows.create }}</button>
    </footer>
  </form>
</template>
<style scoped>
form {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
input[type='file'] {
  width: 100%;
  margin-block: 4px;
}
</style>
