<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { QuitChoice, QuitQuestion } from '../../../../shared/contract/app'
import type { QuitSandboxAnswer, QuitSandboxChoice } from '../../../../shared/sandbox/quitting'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import QuitSandboxRows from './QuitSandboxRows.vue'

/**
 * Die Rückfrage beim Beenden der App, solange Sessions laufen (app-rahmen/27),
 * in der Oberfläche statt als Meldung des Systems. Die Texte kommen vom
 * Hauptprozess. Jede Frage wird genau einmal beantwortet: Esc, ✕, „Abbrechen“
 * und das Verschwinden des Dialogs brechen ab. Dieselbe Oberfläche fragt vor dem
 * Schließen eines Fensters mit laufenden Programmen in Terminals (terminal/44):
 * Dann fehlen Erklärung und „beenden“, und `keep` schließt. Beim Beenden stehen auch die Sandbox-Projekte hier, über
 * die der Nutzer entscheidet (sandbox-projekt/09); vorgewählt ist „Löschen“, wie er es mit „Sandbox“ gewählt hat.
 */
const props = defineProps<{ question: QuitQuestion }>()
const emit = defineEmits<{
  answer: [requestId: number, choice: QuitChoice, sandboxes?: QuitSandboxAnswer[]]
  /** Die Frage ist zu sehen: Das System fragt nicht mehr daneben. */
  shown: [requestId: number]
}>()
const t = useMessages()

const choices = ref<Record<string, QuitSandboxChoice>>(
  Object.fromEntries(
    (props.question.sandboxes ?? []).filter(({ stays }) => !stays).map(({ id }) => [id, 'remove' as const])
  )
)

const describedBy =
  [
    ...(props.question.detail ? ['quit-question-detail'] : []),
    ...(props.question.sandboxes?.length ? ['quit-question-sandboxes'] : [])
  ].join(' ') || undefined

const cancel = (): void => emit('answer', props.question.requestId, 'cancel')

function quit(choice: 'keep' | 'stop'): void {
  const { requestId, sandboxes } = props.question
  if (!sandboxes) return emit('answer', requestId, choice)
  const answers = Object.entries(choices.value).map(([id, chosen]) => ({ id, choice: chosen }))
  emit('answer', requestId, choice, answers)
}

onMounted(() => emit('shown', props.question.requestId))
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    return-focus
    class="modal-dialog question-dialog quit-question"
    role="alertdialog"
    aria-labelledby="quit-question-title"
    :aria-describedby="describedBy"
    @close="cancel"
  >
    <header class="dialog-heading">
      <h1 id="quit-question-title">{{ props.question.message }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <p v-if="props.question.detail" id="quit-question-detail" class="detail">{{ props.question.detail }}</p>
    <QuitSandboxRows
      v-if="props.question.sandboxes?.length"
      id="quit-question-sandboxes"
      v-model="choices"
      :sandboxes="props.question.sandboxes"
    />
    <!--
      Vorgewählt ist, was nichts beendet: Enter lässt die Sessions im
      Hintergrund weiterlaufen. Das Beenden steht abgesetzt links. Schließt die
      Antwort Terminals mit laufendem Programm (`focusCancel`), liegt der Fokus
      auf „Abbrechen“ wie bei „Session beenden“; ohne Sessions ist „keep“ dann das
      Beenden bzw. Schließen selbst und darum `danger`; mit Sandboxes steht, was
      endet, in ihren Zeilen.
    -->
    <div class="actions">
      <button v-if="props.question.stop" type="button" class="button danger stop" @click="answer(() => quit('stop'))">
        {{ props.question.stop }}
      </button>
      <button type="button" class="button quiet cancel" :autofocus="props.question.focusCancel" @click="close">
        {{ props.question.cancel }} <kbd>Esc</kbd>
      </button>
      <button
        type="button"
        :class="props.question.stop || props.question.sandboxes ? 'button primary keep' : 'button danger keep'"
        :autofocus="!props.question.focusCancel"
        @click="answer(() => quit('keep'))"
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
