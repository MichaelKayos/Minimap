<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { fileReasonText } from '../../../../shared/file-problem'
import { PREVIEW_IMAGE_BYTES } from '../../../../shared/explorer'
import { useMessages } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ file: File; path: string; folder: string; current: () => boolean }>()
const emit = defineEmits<{ close: []; insert: [path: string, name: string, folder: string] }>()
const title = useId()
const messages = useMessages()
const labels = computed(() => messages.value.imageInsert)
const edits = useEditingStore()
const name = ref(props.file.name.replace(/\.(png|jpe?g|gif|webp)$/i, '') || labels.value.fallback)
const folder = ref(props.folder)
const busy = ref(false)
const failure = ref('')

async function save() {
  if (busy.value) return
  busy.value = true
  failure.value = ''
  try {
    if (props.file.size > PREVIEW_IMAGE_BYTES) {
      failure.value = fileReasonText('too-large', messages.value.failures.file)
      return
    }
    const data = new Uint8Array(await props.file.arrayBuffer())
    if (!props.current()) {
      failure.value = labels.value.changed
      return
    }
    const result = await edits.saveDocumentImage({
      path: props.path,
      name: name.value.trim(),
      folder: folder.value.trim(),
      data
    })
    if ('reason' in result) {
      const reason = result.reason
      failure.value =
        reason === 'type' || reason === 'invalid'
          ? labels.value[reason]
          : fileReasonText(reason, messages.value.failures.file)
    } else if (props.current()) emit('insert', result.path, name.value.trim(), folder.value.trim())
    else failure.value = labels.value.saved(result.path)
  } catch {
    failure.value = fileReasonText('failed', messages.value.failures.file)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <ModalDialog
    class="modal-dialog image-insert"
    :aria-labelledby="title"
    :busy="busy"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading"><h1 :id="title">{{ labels.title }}</h1></header>
    <form @submit.prevent="save">
      <div class="fields">
        <label
          >{{ labels.name }}<input v-model="name" name="name" maxlength="140" required autofocus :disabled="busy"
        /></label>
        <label>{{ labels.folder }}<input v-model="folder" name="folder" required :disabled="busy" /></label>
        <p>{{ labels.hint }}</p>
        <p v-if="failure" class="failure" role="alert">{{ failure }}</p>
      </div>
      <footer class="actions">
        <button type="button" class="button quiet" :disabled="busy" @click="emit('close')">
          {{ messages.files.editing.cancel }}
        </button>
        <button type="submit" class="button primary" :disabled="busy || !name.trim() || !folder.trim()">
          {{ labels.insert }}
        </button>
      </footer>
    </form>
  </ModalDialog>
</template>
<style scoped>
.image-insert {
  width: min(420px, calc(100vw - 32px));
}
.fields,
label {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.fields {
  padding: 16px;
  gap: 14px;
}
input {
  width: 100%;
  min-width: 0;
}
p {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.failure {
  color: var(--red);
}
</style>
