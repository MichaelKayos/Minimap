<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { unexpected } from '../../../shared/failure'
import { renameBlock, sessionByAnyId, type Session } from '../../../shared/session'
import { cleanSessionName } from '../../../shared/session-name'
import { canRename } from '../session-actions'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'
import { errorText } from '../readable-error'
import { useSessionsStore } from '../stores/sessions'

/** Der Dialog „Umbenennen“. */
const props = defineProps<{ sessionId: string; sessions: Session[] }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()

// Nach `/bg` läuft dieselbe Session unter einer neuen ID weiter.
const session = computed(() => sessionByAnyId(props.sessions, props.sessionId))
/** Auch während der Dialog offen ist, kann sich ändern, ob es geht. */
const blocked = computed(() => session.value && renameBlock(session.value, t.value))

const name = ref(session.value?.title ?? '')
const pending = ref(false)
const failure = ref('')
const possible = computed(() =>
  canRename({ found: !!session.value, pending: pending.value, blocked: blocked.value, cleanName: cleanSessionName(name.value) })
)

const dialog = useTemplateRef('dialog')
const field = useTemplateRef('field')

onMounted(() => {
  dialog.value!.showModal()
  field.value!.select()
})

// Die Session ist verschwunden. Ein laufendes Umbenennen meldet selbst, und
// seine Meldung bleibt stehen.
watch(
  () => !session.value && !pending.value && !failure.value,
  (gone) => {
    if (gone) emit('close')
  },
  { immediate: true }
)

const sessionStore = useSessionsStore()

async function submit(): Promise<void> {
  const target = session.value
  if (!target || !possible.value) return
  pending.value = true
  failure.value = ''
  const result = await sessionStore
    .rename({ sessionId: target.id, name: name.value })
    .catch((error: unknown) => ({ ok: false as const, failure: unexpected(errorText(error)) }))
  pending.value = false
  if (result.ok) emit('close')
  else failure.value = result.failure.message
}

/** Während des Umbenennens bleibt der Dialog: Die App tippt vielleicht gerade. */
function cancel(): void {
  if (!pending.value) emit('close')
}

/** Der Browser schloss ihn trotzdem, etwa nach zweimal Esc. */
function closed(): void {
  if (pending.value) dialog.value?.showModal()
  else emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="modal-dialog simple-dialog rename-dialog"
    aria-labelledby="rename-title"
    @cancel.prevent="cancel"
    @close="closed"
  >
    <header class="dialog-heading">
      <h1 id="rename-title">{{ t.sessionDialogs.rename.title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        :disabled="pending"
        @click="cancel"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <label>
          {{ t.sessionDialogs.rename.newName }}
          <input
            ref="field"
            v-model="name"
            type="text"
            autocomplete="off"
            spellcheck="false"
            autofocus
            :readonly="pending"
          />
        </label>
        <p v-if="!session && !pending" class="notice">{{ t.sessionDialogs.rename.gone }}</p>
        <p v-else-if="blocked && !pending" class="notice">{{ blocked }}</p>
        <p v-if="failure" class="failure" role="alert">{{ failure }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="pending" @click="cancel">
          {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary confirm" :disabled="!possible">
          {{ pending ? t.sessionDialogs.rename.renaming : t.sessionDialogs.rename.rename }}
          <kbd v-if="!pending">Enter</kbd>
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` und `simple-dialog` in dialog.css. */
.rename-dialog {
  width: min(470px, calc(100vw - 24px));
  overflow: auto;
}

.fields {
  display: grid;
  gap: 11px;
  padding: 14px 16px;
}

.fields label {
  display: grid;
  gap: 4px;
  color: var(--muted);
  font-size: var(--text-s);
}

input {
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.notice,
.failure {
  margin: 0;
  overflow-wrap: anywhere;
}

.notice {
  color: var(--muted);
}

.failure {
  color: var(--red);
}

.actions {
  flex-wrap: wrap;
}
</style>
