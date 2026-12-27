<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ConfirmQuestion } from '../../stores/dialogs'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

/**
 * Eine Rückfrage mit Ja und Nein (`dialogs.confirm`, app-rahmen/52), in der
 * Oberfläche statt als Meldung des Systems, etwa vor dem Beenden einer
 * Session. Jede Frage wird genau einmal beantwortet: Esc, ✕, „Abbrechen“ und
 * das Verschwinden des Dialogs zählen als Nein.
 */
const props = defineProps<{ question: ConfirmQuestion }>()
const emit = defineEmits<{ answer: [confirmed: boolean] }>()
const t = useMessages()
const cancelFirst = computed(() => {
  const { destructive, preferCancel, pending } = props.question
  return !!(destructive || preferCancel || pending)
})
function alternative() {
  const choice = props.question.alternative
  emit('answer', false)
  choice?.choose()
}
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    return-focus
    class="modal-dialog question-dialog confirm-dialog"
    :class="props.question.name"
    role="alertdialog"
    aria-labelledby="confirm-title"
    :aria-describedby="props.question.body ? 'confirm-detail' : undefined"
    @close="emit('answer', false)"
  >
    <header class="dialog-heading">
      <h1 id="confirm-title">{{ props.question.title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <!-- Solange `aria-busy` gilt, schweigt der Vorleser: Er liest nur die fertige Erklärung. -->
    <p
      v-if="props.question.body"
      id="confirm-detail"
      class="detail"
      :aria-live="props.question.pending === undefined ? undefined : 'polite'"
      :aria-busy="props.question.pending"
    >
      {{ props.question.body }}
    </p>
    <button
      v-if="props.question.alternative"
      type="button"
      class="button quiet alternative"
      @click="answer(alternative)"
    >
      {{ props.question.alternative.label }}
    </button>
    <!--
      Zerstört Ja etwas, liegt der Fokus auf „Abbrechen“: Enter oder ein Tippen,
      das eigentlich dem Terminal galt, richtet nichts an. Ja braucht dann einen Klick oder Tab.
    -->
    <div class="actions">
      <button type="button" class="button quiet cancel" :autofocus="cancelFirst" @click="close">
        {{ props.question.cancel ?? t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button
        type="button"
        class="button confirm"
        :class="props.question.destructive ? 'danger' : 'primary'"
        :autofocus="!cancelFirst"
        :disabled="props.question.pending"
        :data-room="props.question.actionRoom"
        @click="answer(() => emit('answer', true))"
      >
        {{ props.question.action }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf, Erklärung und Knopfleiste: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.confirm-dialog {
  width: min(430px, calc(100vw - 24px));
}
/* Unsichtbar unter dem Text: der längste, den der Knopf noch bekommt. */
.confirm[data-room] {
  display: inline-grid;
  row-gap: 0;
}
.confirm[data-room]::after {
  height: 0;
  overflow: hidden;
  visibility: hidden;
  content: attr(data-room);
}
/* Platz für zwei Zeilen, damit die Knöpfe stehen bleiben, wenn die Antworten kommen. */
.sandbox-remove .detail {
  box-sizing: border-box;
  min-height: calc(2lh + 28px);
}
.git-publish-confirm .detail {
  white-space: pre-line;
  overflow-wrap: anywhere;
  max-height: 45vh;
  overflow: auto;
}
</style>
