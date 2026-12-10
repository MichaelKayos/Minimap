<script setup lang="ts">
import type { QuitChoice, QuitQuestion } from '../../../../shared/contract/app'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

/**
 * Die Rückfrage beim Beenden der App, solange Sessions laufen (app-rahmen/27),
 * in der Oberfläche statt als Meldung des Systems. Die Texte kommen vom
 * Hauptprozess. Jede Frage wird genau einmal beantwortet: Esc, ✕, „Abbrechen“
 * und das Verschwinden des Dialogs brechen ab. Dieselbe Oberfläche fragt vor dem
 * Schließen eines Fensters mit laufenden Programmen in Terminals (terminal/44):
 * Dann fehlen Erklärung und „beenden“, und `keep` schließt.
 */
const props = defineProps<{ question: QuitQuestion }>()
const emit = defineEmits<{ answer: [requestId: number, choice: QuitChoice] }>()
const t = useMessages()

const reply = (choice: QuitChoice): void => emit('answer', props.question.requestId, choice)
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    class="modal-dialog question-dialog quit-question"
    role="alertdialog"
    aria-labelledby="quit-question-title"
    :aria-describedby="props.question.detail ? 'quit-question-detail' : undefined"
    @close="reply('cancel')"
  >
    <header class="dialog-heading">
      <h1 id="quit-question-title">{{ props.question.message }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <p v-if="props.question.detail" id="quit-question-detail" class="detail">{{ props.question.detail }}</p>
    <!--
      Vorgewählt ist, was nichts beendet: Enter lässt die Sessions im
      Hintergrund weiterlaufen. Das Beenden steht abgesetzt links. Schließt die
      Antwort Terminals mit laufendem Programm (`focusCancel`), liegt der Fokus
      auf „Abbrechen“ wie bei „Session beenden“; ohne Sessions ist „keep“ dann das
      Beenden bzw. Schließen selbst und darum `danger`.
    -->
    <div class="actions">
      <button v-if="props.question.stop" type="button" class="button danger stop" @click="answer(() => reply('stop'))">
        {{ props.question.stop }}
      </button>
      <button type="button" class="button quiet cancel" :autofocus="props.question.focusCancel" @click="close">
        {{ props.question.cancel }} <kbd>Esc</kbd>
      </button>
      <button
        type="button"
        :class="props.question.stop ? 'button primary keep' : 'button danger keep'"
        :autofocus="!props.question.focusCancel"
        @click="answer(() => reply('keep'))"
      >
        {{ props.question.keep }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf, Erklärung und Knopfleiste: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.quit-question {
  /* Breiter als 528px: Die drei langen Antworten passen so auf eine Zeile. */
  width: min(640px, calc(100vw - 24px));
}

/* Bei schmalem Fenster umbrechen statt abschneiden. */

.stop {
  margin-inline-end: auto;
}
</style>
