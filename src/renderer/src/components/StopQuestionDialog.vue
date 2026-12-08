<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { StopQuestion } from '../../../shared/session'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'

/**
 * Die Rückfrage vor dem Beenden einer Session, in der Oberfläche statt als
 * Meldung des Systems. Jede Frage wird genau einmal beantwortet: Esc, ✕,
 * „Abbrechen“ und das Verschwinden des Dialogs zählen als Nein.
 */
const props = defineProps<{ question: StopQuestion }>()
const emit = defineEmits<{ answer: [confirmed: boolean] }>()
const t = useMessages()

const dialog = useTemplateRef('dialog')
let answered = false

function answer(confirmed: boolean): void {
  if (answered) return
  answered = true
  emit('answer', confirmed)
}

onMounted(() => dialog.value!.showModal())
onBeforeUnmount(() => answer(false))
</script>

<template>
  <dialog
    ref="dialog"
    class="modal-dialog simple-dialog stop-question"
    role="alertdialog"
    aria-labelledby="stop-question-title"
    aria-describedby="stop-question-detail"
    @cancel.prevent="answer(false)"
    @close="answer(false)"
  >
    <header class="dialog-heading">
      <h1 id="stop-question-title">{{ props.question.message }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="answer(false)"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <p id="stop-question-detail" class="detail">{{ props.question.detail }}</p>
    <!--
      Der Fokus liegt auf „Abbrechen“: Enter oder ein Tippen, das eigentlich dem
      Terminal galt, beendet nichts. „Beenden“ braucht einen Klick oder Tab.
    -->
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus @click="answer(false)">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button danger confirm" @click="answer(true)">{{ t.sessionDialogs.stop.stop }}</button>
    </div>
  </dialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` und `simple-dialog` in dialog.css. */
.stop-question {
  width: min(430px, calc(100vw - 24px));
  white-space: normal;
  overflow: auto;
}

h1 {
  overflow-wrap: anywhere;
}

.close {
  flex-shrink: 0;
}

.detail {
  margin: 0;
  padding: 14px 16px;
  color: var(--muted);
}
</style>
