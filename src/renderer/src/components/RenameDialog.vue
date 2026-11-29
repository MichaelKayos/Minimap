<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { renameBlock, sessionByAnyId, type Session } from '../../../shared/session'
import { cleanSessionName } from '../../../shared/session-name'

/** Der Dialog „Umbenennen“. */
const props = defineProps<{ sessionId: string; sessions: Session[] }>()
const emit = defineEmits<{ close: [] }>()

// Nach `/bg` läuft dieselbe Session unter einer neuen ID weiter.
const session = computed(() => sessionByAnyId(props.sessions, props.sessionId))
/** Auch während der Dialog offen ist, kann sich ändern, ob es geht. */
const blocked = computed(() => session.value && renameBlock(session.value))

const name = ref(session.value?.title ?? '')
const pending = ref(false)
const failure = ref('')
const possible = computed(() => !pending.value && !blocked.value && !!cleanSessionName(name.value))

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

async function submit(): Promise<void> {
  if (!possible.value) return
  pending.value = true
  failure.value = ''
  const result = await window.minimap
    .renameSession(session.value!.id, name.value)
    .catch((error: unknown) => ({ ok: false as const, failure: String(error) }))
  pending.value = false
  if (result.ok) emit('close')
  else failure.value = result.failure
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
    class="rename-dialog"
    aria-labelledby="rename-title"
    @cancel.prevent="cancel"
    @close="closed"
  >
    <h1 id="rename-title">Session umbenennen</h1>
    <form @submit.prevent="submit">
      <input
        ref="field"
        v-model="name"
        type="text"
        aria-label="Neuer Name"
        autocomplete="off"
        spellcheck="false"
        :readonly="pending"
      />
      <p v-if="blocked && !pending" class="notice">{{ blocked }}</p>
      <p v-if="failure" class="failure" role="alert">{{ failure }}</p>
      <div class="actions">
        <button type="button" class="button" :disabled="pending" @click="cancel">Abbrechen</button>
        <button type="submit" class="button confirm" :disabled="!possible">
          {{ pending ? 'Wird umbenannt …' : 'Umbenennen' }}
        </button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.rename-dialog {
  width: min(440px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: 16px 20px;
  color: #cccccc;
  background: #252526;
  border: 1px solid #5a5a5a;
  border-radius: 8px;
  box-shadow: 0 12px 40px #000c;
}

.rename-dialog::backdrop {
  background: #0008;
}

h1 {
  margin: 0 0 12px;
  font-size: 15px;
}

form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

input {
  padding: 5px 8px;
  font: inherit;
  color: inherit;
  background: #3c3c3c;
  border: 1px solid #5a5a5a;
  border-radius: 4px;
}

.notice,
.failure {
  margin: 0;
  overflow-wrap: anywhere;
}

.notice {
  color: #9d9d9d;
}

.failure {
  color: #f48771;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.confirm {
  color: #ffffff;
  background: #0e639c;
}

.confirm:disabled {
  opacity: 0.5;
}
</style>
