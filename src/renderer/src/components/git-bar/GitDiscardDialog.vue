<script setup lang="ts">
/**
 * Destruktive Rückfrage „Änderungen verwerfen“ (git-integration/06, I4, I5):
 * nennt alle betroffenen Dateien, hebt neue, nicht verfolgte Dateien eigens
 * hervor (die Auswahl bleibt dann gesperrt) und nennt laufende Sessions im Hauptordner.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { canConfirmDiscard, discardSessionsText, discardTitle } from '../../git-bar/discard-rules'
import { useGitDiscardStore } from '../../stores/git-discard'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const t = useMessages()
const discard = useGitDiscardStore()
const pending = computed(() => discard.pending)
const blocked = computed(() => !canConfirmDiscard(pending.value, discard.busy))
const title = computed(() => (pending.value ? discardTitle(pending.value.rows) : ''))
const sessionsLine = computed(() => (pending.value ? discardSessionsText(pending.value.sessions) : undefined))

function confirmDiscard(): void {
  void discard.confirm()
}
</script>

<template>
  <ModalDialog
    v-if="pending"
    v-slot="{ close }"
    :busy="discard.busy"
    return-focus
    class="modal-dialog question-dialog discard-dialog"
    role="alertdialog"
    aria-labelledby="git-discard-title"
    @close="discard.cancel()"
  >
    <header class="dialog-heading">
      <h1 id="git-discard-title">{{ title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :disabled="discard.busy"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="close"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <dl class="facts">
      <dt>{{ t.gitDiscard.files }}</dt>
      <dd>
        <ul class="discard-files">
          <li v-for="row in pending.rows" :key="row.key" class="mono discard-file">
            <span class="file-kind" aria-hidden="true">{{ t.gitBar.kinds[row.change].letter }}</span>
            <span class="visually-hidden">{{ t.gitBar.kinds[row.change].word }}</span>
            <span class="file-path">{{ row.path }}</span>
          </li>
        </ul>
      </dd>
      <template v-if="pending.untracked.length > 0">
        <dt>{{ t.gitDiscard.untrackedLabel }}</dt>
        <dd class="untracked-warning">
          {{ pending.proof ? t.gitDiscard.recovery(pending.untracked.length) : t.gitDiscard.untrackedBlocked }}
        </dd>
      </template>
      <template v-if="sessionsLine">
        <dt>{{ t.gitDiscard.sessionsLabel }}</dt>
        <dd class="sessions-warning">{{ sessionsLine }}</dd>
      </template>
    </dl>
    <p v-if="pending.error" class="detail failure" role="alert">{{ pending.error }}</p>
    <!-- Destruktive Aktion: Fokus liegt auf „Abbrechen“, damit Enter nichts versehentlich verwirft. -->
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus :disabled="discard.busy" @click="close">
        {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button danger confirm" :disabled="blocked" @click="confirmDiscard">
        {{ discard.busy ? t.gitDiscard.running : t.gitDiscard.action }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.discard-dialog {
  width: min(460px, calc(100vw - 24px));
}

.discard-files {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 200px;
  overflow: auto;
}

.discard-file {
  display: flex;
  gap: 8px;
  font-size: var(--text-s);
}

.file-kind {
  flex: none;
  width: 1ch;
  color: var(--hidden);
  text-align: center;
}

.file-path {
  min-width: 0;
  overflow-wrap: anywhere;
}

.untracked-warning {
  color: var(--red);
}

.sessions-warning {
  color: var(--amber);
}
</style>
