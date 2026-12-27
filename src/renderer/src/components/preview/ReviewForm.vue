<script setup lang="ts">
import { computed, onScopeDispose, ref } from 'vue'
import type { ReviewNote } from '../../../../shared/review-notes'
import type { DocumentSelection } from '../../preview/document-selection'
import { createReviewAnchor } from '../../preview/review-anchor'
import { useEditingStore } from '../../stores/editing'
import { useMessages } from '../../composables/use-i18n'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ path: string; source: string | undefined; selection: DocumentSelection }>()
const emit = defineEmits<{ cancel: []; saved: [id: string] }>()
const editing = useEditingStore()
const messages = useMessages()
const labels = computed(() => messages.value.reviewNotes)
const body = ref('')
const kind = ref<ReviewNote['kind']>('comment')
const busy = ref(false)
const failed = ref(false)
const original = props.source
const path = props.path
const current = computed(() => props.source === original && props.path === path)
const allowed = computed(
  () => current.value && !busy.value && !!body.value.trim() && props.selection.markdown.length <= 32000
)
let alive = true
onScopeDispose(() => {
  alive = false
})

async function save() {
  if (!allowed.value || original === undefined) return
  busy.value = true
  failed.value = false
  try {
    const anchor = await createReviewAnchor(original, { ...props.selection, quote: props.selection.markdown })
    if (!alive || !current.value) return
    const result = await editing.saveReviewNote(
      { action: 'create', path, kind: kind.value, body: body.value, anchor },
      () => alive && current.value
    )
    if (!alive) return
    if ('note' in result) emit('saved', result.note.id)
    else failed.value = result.reason !== 'cancelled'
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <ModalDialog
    class="modal-dialog review-form"
    :aria-label="labels.title"
    :busy="busy"
    return-focus
    @close="emit('cancel')"
  >
    <form @submit.prevent="save">
      <h2>{{ labels.title }}</h2>
      <blockquote>{{ selection.quote }}</blockquote>
      <label
        >{{ labels.kind }}
        <select v-model="kind" :disabled="busy">
          <option v-for="(label, key) in labels.kinds" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label
        >{{ labels.body }}
        <textarea
          v-model="body"
          autofocus
          rows="5"
          maxlength="32000"
          :disabled="busy"
          @keydown.ctrl.enter.prevent="save"
          @keydown.meta.enter.prevent="save"
        ></textarea>
      </label>
      <p role="alert" v-if="!current">{{ labels.changed }}</p>
      <p role="alert" v-else-if="selection.markdown.length > 32000">{{ labels.long }}</p>
      <p role="alert" v-else-if="failed">{{ labels.failed }}</p>
      <footer class="actions">
        <button class="button review-cancel" type="button" :disabled="busy" @click="emit('cancel')">
          {{ labels.cancel }}
        </button>
        <button class="button primary" type="submit" :disabled="!allowed">{{ labels.save }}</button>
      </footer>
    </form>
  </ModalDialog>
</template>
<style scoped>
.review-form {
  width: min(440px, calc(100vw - 32px));
  white-space: normal;
}
form,
label {
  display: grid;
  gap: 8px;
  min-width: 0;
}
form {
  gap: 14px;
}
h2 {
  font-size: var(--text-l);
  margin: 0;
}
blockquote {
  padding: 6px 12px;
  border-inline-start: 2px solid var(--accent);
  margin: 0;
  max-height: 7em;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
textarea,
select {
  width: 100%;
  border: 1px solid var(--line-strong);
  color: var(--text);
  background: var(--base);
  padding: 8px;
  font: inherit;
  border-radius: var(--radius-s);
}
</style>
