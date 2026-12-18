<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import { anchorName } from '../../workflow/ticket-notes'
const props = defineProps<{ model: TicketNotes }>()
const t = useMessages()
const words = computed(() => t.value.workflow.ticketNotes)
const area = useTemplateRef('area')
const saving = ref(false)
onMounted(() => area.value?.focus())
watch(
  () => props.model.editor,
  () => area.value?.focus(),
  { flush: 'post' }
)
async function save() {
  if (saving.value) return
  saving.value = true
  try {
    await props.model.save()
  } finally {
    saving.value = false
  }
}
</script>
<template>
  <form v-if="model.editor" class="note-editor" @submit.prevent="save" @keydown.esc.stop.prevent="model.close()">
    <label
      >{{ anchorName(model.editor.anchor) }}
      <textarea
        ref="area"
        :value="model.editor.text"
        :disabled="saving"
        maxlength="50000"
        rows="3"
        :aria-label="words.note"
        @input="model.input(($event.target as HTMLTextAreaElement).value)"
        @keydown.ctrl.enter.prevent="save"
        @keydown.meta.enter.prevent="save"
      />
    </label>
    <div>
      <button type="button" @click="model.close()">{{ words.cancel }}</button>
      <button type="submit" class="save-note" :disabled="saving || !model.editor.text.trim()">{{ words.save }}</button>
    </div>
    <p v-if="model.error" role="alert">{{ model.error === 'changed' ? words.conflict : words.error }}</p>
  </form>
</template>
<style scoped>
.note-editor {
  background: var(--sidebar);
  padding: 10px 14px;
  min-width: 0;
  max-height: 45%;
  overflow: auto;
  overflow-wrap: anywhere;
  border-top: 1px solid var(--line);
  font-size: var(--text-s);
}
textarea {
  display: block;
  box-sizing: border-box;
  width: 100%;
  margin: 8px 0;
  padding: 8px;
  resize: vertical;
  font: inherit;
  color: var(--text);
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}
.note-editor div {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
button {
  color: var(--text);
  background: none;
  border: 1px solid var(--line);
  padding: 5px 10px;
  border-radius: var(--radius-s);
  cursor: pointer;
}
.save-note {
  background: var(--accent);
  color: var(--base);
}
button:disabled {
  opacity: 0.5;
}
</style>
