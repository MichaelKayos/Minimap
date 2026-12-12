<script setup lang="ts">
/**
 * „Vorbereiten“ an einem nicht vorbereiteten Worktree (worktree-management/20,
 * Spec Q34, Q40): ein kleiner Dialog statt des Aufbaus einer Session, denn es
 * startet keine Session (StartSteps.vue gehört zum Aufbau, mit „Ohne
 * Vorbereitung starten“). Der laufende Schritt als Wort mit Anzeige
 * (`role="status"`), „Abbrechen“ wie beim Anlegen; warten Befehle auf
 * Zustimmung, dieselbe Rückfrage wie im Aufbau (StartApproval.vue, ohne Start);
 * scheitert es, der Grund. Esc bricht ab wie „Abbrechen“.
 */
import { computed, useId } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { prepareStatusText } from '../../sessions/worktree-preparation'
import type { Preparing } from '../../stores/worktree-preparation'
import { useWorktreePreparationStore } from '../../stores/worktree-preparation'
import StartApproval from '../sessions/StartApproval.vue'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ preparing: Preparing }>()

const t = useMessages()
const store = useWorktreePreparationStore()
const titleId = useId()
const words = computed(() => t.value.sidebar.worktreeList.prepareDialog)
const waiting = computed(() => props.preparing.state === 'running' || props.preparing.state === 'cancelling')
const status = computed(() => prepareStatusText(props.preparing))
</script>

<template>
  <ModalDialog
    v-slot="{ close }"
    :busy="preparing.state === 'cancelling'"
    class="modal-dialog question-dialog worktree-prepare"
    role="dialog"
    :aria-labelledby="titleId"
    @close="store.cancel()"
  >
    <header class="dialog-heading">
      <h1 :id="titleId">{{ words.title(worktreeName(preparing.path)) }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <p class="detail" :class="{ waiting }" role="status">
      <span v-if="waiting" class="spinner" aria-hidden="true"></span>{{ status }}
    </p>
    <p v-if="preparing.state === 'failed'" class="detail failure" role="alert">{{ preparing.failure }}</p>
    <StartApproval
      v-if="preparing.state === 'asking'"
      no-start
      :commands="preparing.commands?.join('\n')"
      :origins="preparing.origins"
      @run="store.run()"
      @cancel="close"
    />
    <div v-else class="actions">
      <button
        v-if="waiting"
        type="button"
        class="button quiet cancel"
        autofocus
        :disabled="preparing.state === 'cancelling'"
        @click="store.cancel()"
      >
        {{ t.start.steps.cancel }} <kbd>Esc</kbd>
      </button>
      <button v-else type="button" class="button" autofocus @click="close">{{ words.close }}</button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.worktree-prepare {
  width: min(520px, calc(100vw - 24px));
}

.detail.waiting {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.spinner {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
}
</style>
