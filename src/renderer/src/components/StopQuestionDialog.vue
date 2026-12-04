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
    class="stop-question"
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
.stop-question {
  width: min(430px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  box-sizing: border-box;
  padding: 0;
  color: var(--text);
  white-space: normal;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  overflow: auto;
}

.stop-question::backdrop {
  background: var(--backdrop);
}

h1 {
  margin: 0;
  font-size: var(--text-l);
  overflow-wrap: anywhere;
}

.dialog-heading,
.actions {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 12px 16px;
}

.dialog-heading {
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
}

.close {
  width: 30px;
  height: 30px;
  min-height: 0;
  flex-shrink: 0;
  padding: 0;
}

.detail {
  margin: 0;
  padding: 14px 16px;
  color: var(--muted);
}

.actions {
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}
</style>
