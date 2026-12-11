<script setup lang="ts">
/**
 * Der Rahmen der Rückfragen an einem Worktree (worktree-management/11):
 * „Aufräumen“ (WorktreeCleanUpDialog.vue), „Eintrag entfernen …“
 * (WorktreeRemoveEntriesDialog.vue) und „Worktree entfernen …“
 * (WorktreeCleanUpDialog.vue mit `keepsBranch`, worktree-management/17). Kopf, die Angaben als
 * Slot, eine Zeile für Lesen, Arbeiten oder Grund, darunter Git's erste Zeile,
 * und die Knöpfe; der Fokus liegt auf „Abbrechen“.
 * Solange Git liest oder arbeitet, dreht sich eine Anzeige neben dem Wort.
 */
import { useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

defineProps<{
  title: string
  confirmLabel: string
  /** Darf „Bestätigen“ jetzt? */
  ready: boolean
  running: boolean
  /** Unter den Angaben: was gerade ist, oder als `failure` der Grund. */
  detail?: string | undefined
  failure?: boolean | undefined
  /** Git liest oder arbeitet noch: die Anzeige neben dem Wort. */
  waiting?: boolean | undefined
  /** Git's erste Zeile unter dem Grund, wenn es verweigerte (worktree-management/17). */
  gitMessage?: string | undefined
}>()
const emit = defineEmits<{ close: []; confirm: [] }>()

const t = useMessages()
const titleId = useId()
</script>

<template>
  <ModalDialog
    v-slot="{ close }"
    :busy="running"
    class="modal-dialog question-dialog worktree-question"
    role="alertdialog"
    :aria-labelledby="titleId"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 :id="titleId">{{ title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <slot />
    <p v-if="detail" class="detail" :class="{ failure, waiting }" :role="failure ? 'alert' : 'status'">
      <span v-if="waiting" class="spinner" aria-hidden="true"></span>{{ detail }}
    </p>
    <p v-if="failure && gitMessage" class="git-message">{{ gitMessage }}</p>
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus :disabled="running" @click="close">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button danger confirm" :disabled="!ready || running" @click="emit('confirm')">
        {{ confirmLabel }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf, Angaben (`.facts`) und Knopfleiste: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.worktree-question {
  width: min(520px, calc(100vw - 24px));
}

.detail.waiting {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Git's eigene Zeile, wie es sie schrieb. */
.git-message {
  margin: 0;
  color: var(--muted);
  font: var(--text-s) / 1.5 var(--mono);
  overflow-wrap: anywhere;
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.spinner {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
}
</style>
