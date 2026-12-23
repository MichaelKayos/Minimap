<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useInterviewsStore } from '../../stores/studio-assistants/interviews'
import ModalDialog from '../ui/ModalDialog.vue'
import { revisePending } from '../../studio-assistants/interview'
const editing = ref('')
const buffer = ref('')
function edit() {
  const t = talk.value
  if (!t) return
  editing.value = t.id
  buffer.value = t.turns.at(-1)?.text ?? ''
}
function resend() {
  const t = talk.value
  if (!t || editing.value !== t.id || store.busy || !revisePending(t, buffer.value.trim())) return
  editing.value = ''
  void store.ask()
}
const store = useInterviewsStore()
const messages = useMessages()
const w = computed(() => messages.value.studioAssistants.interview)
const talk = computed(() => store.current)
</script>
<template>
  <div v-if="store.saveError" role="alert">
    {{ w.unsaved }} · {{ w[store.saveError] }}
    <button type="button" class="button" @click="store.persist()">{{ w.retry }}</button>
  </div>
  <div v-if="store.busy" role="status">{{ w.busy }}</div>
  <div v-else-if="talk?.pending" role="alert">
    {{ store.error ? w[store.error] : w.pending }}
    <button type="button" class="button quiet" data-edit-pending @click="edit">{{ w.revise }}</button>
    <ModalDialog
      v-if="editing === talk.id"
      class="modal-dialog form-dialog studio-dialog"
      return-focus
      aria-labelledby="pending-heading"
      @close="editing = ''"
    >
      <header class="dialog-heading"><h1 id="pending-heading">{{ w.revise }}</h1></header>
      <form @submit.prevent="resend">
        <div class="fields">
          <textarea
            v-model="buffer"
            autofocus
            required
            rows="8"
            aria-labelledby="pending-heading"
            data-revised-message
          />
        </div>
        <footer class="dialog-actions">
          <button type="button" class="button quiet" @click="editing = ''">{{ w.cancel }}</button>
          <button type="submit" class="button primary" :disabled="!buffer.trim()">{{ w.resend }}</button>
        </footer>
      </form>
    </ModalDialog>
    <button type="button" class="button" data-interview-retry @click="store.ask()">{{ w.retry }}</button>
  </div>
  <div v-else-if="store.error" role="alert">{{ w[store.error] }}</div>
</template>
