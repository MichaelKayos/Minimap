<script setup lang="ts">
/**
 * Dialog „Stash anlegen“ (git-integration/10, I15): optionale Nachricht,
 * Zahl der Änderungen (mit Hinweis auf nicht verfolgte Dateien) und, falls
 * Sessions im Hauptordner arbeiten, der Hinweis nach I4.
 */
import { computed, ref } from 'vue'
import type { FolderSession } from '../../../../shared/git/main-folder-sessions'
import { useMessages } from '../../composables/use-i18n'
import { sessionsGuardText } from '../../git-bar/stash-rows'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{
  changesCount: number
  hasUntracked: boolean
  sessions: readonly FolderSession[]
  busy: boolean
  error?: string | undefined
}>()
const emit = defineEmits<{ close: []; submit: [message: string] }>()

const t = useMessages()
const message = ref('')
const sessionsLine = computed(() => (props.sessions.length > 0 ? sessionsGuardText(props.sessions) : undefined))

function submit(): void {
  if (!props.busy) emit('submit', message.value)
}
</script>

<template>
  <ModalDialog
    v-slot="{ close }"
    :busy="busy"
    return-focus
    class="modal-dialog form-dialog question-dialog stash-create-dialog"
    aria-labelledby="stash-create-title"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="stash-create-title">{{ t.gitStashes.create.title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :disabled="busy"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="close"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="field-wrap">
        <label class="field">
          <span>{{ t.gitStashes.create.message }}</span>
          <input v-model="message" type="text" autofocus :disabled="busy" />
        </label>
      </div>
      <dl class="facts">
        <dt>{{ t.gitStashes.create.changes }}</dt>
        <dd>
          <span>{{ t.gitStashes.files(changesCount) }}</span>
          <span v-if="hasUntracked" class="untracked">{{ t.gitStashes.create.untracked }}</span>
        </dd>
        <template v-if="sessionsLine">
          <dt>{{ t.gitStashes.create.sessions }}</dt>
          <dd class="sessions-warning">{{ sessionsLine }}</dd>
        </template>
      </dl>
      <p v-if="error" class="detail failure" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="busy" @click="close">
          {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="busy">
          {{ busy ? t.gitStashes.create.running : t.gitStashes.create.submit }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.stash-create-dialog {
  width: min(440px, calc(100vw - 24px));
}

.field-wrap {
  padding: 14px 16px 0;
}

.untracked {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  font-size: var(--text-s);
}

.sessions-warning {
  color: var(--amber);
}
</style>
