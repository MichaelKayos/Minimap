<script setup lang="ts">
/**
 * „Nach … kopieren“ und „Nach … verschieben“ (whiteboards/07, Spec Entscheidungen 7, 8, 15 und 16;
 * Clickdummy `copy`, `personal&move`): Ausgangs- und Zielbereich, der Pfad im Ziel, Name und
 * Gruppe des Ziels und die Vorschau des Boards, wie es im Ziel steht, mit den Bezügen, die dort
 * neutral werden. Beim Verschieben steht vor der Bestätigung, dass das Board am Ursprung geht.
 * Ein leerer, ungültiger oder im Ziel vergebener Name sperrt die Bestätigung; ein Grund des
 * Hauptprozesses steht unter den Feldern, der Name bleibt zum Ändern stehen.
 */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { EntryPath } from '../../../../shared/brands'
import { MAX_WHITEBOARD_NAME } from '../../../../shared/whiteboard/file-name'
import { boardNameProblem, boardTarget } from '../../../../shared/whiteboards/board-name'
import { useMessages } from '../../composables/use-i18n'
import type { TransferPreview, TransferRequest } from '../../composables/use-whiteboard-transfer'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import WhiteboardCarriedPreview from './WhiteboardCarriedPreview.vue'

const props = defineProps<{
  request: TransferRequest
  preview: TransferPreview | undefined
  choices: readonly { id: string; path: string }[]
  targetPaths: readonly string[]
  /** Der Ordner neuer Boards im Ziel; fehlt, solange er nicht bekannt ist. */
  targetFolder: EntryPath | undefined
  checking: boolean
  busy: boolean
  error: string
}>()
const emit = defineEmits<{ close: []; submit: [name: string, group: string | undefined] }>()
const t = useMessages()
const words = computed(() => t.value.whiteboardTransfer)
const scopes = computed(() => t.value.whiteboards.scope)

const name = ref(props.request.board.name)
/** Die gewählte Gruppe im Ziel; `''` heißt „Ohne Gruppe“. */
const group = ref('')
const edited = ref(false)

const problem = computed(() => boardNameProblem(props.targetFolder, name.value, props.targetPaths))
const targetPath = computed(() => boardTarget(props.targetFolder, name.value))
const message = computed(() => {
  if (props.error && !edited.value) return props.error
  return problem.value === 'invalid' || problem.value === 'exists' ? words.value.problem[problem.value] : ''
})
const title = computed(() => (props.request.move ? words.value.moveTitle : words.value.copyTitle))
const confirm = computed(() => {
  if (props.request.move) return props.busy ? words.value.moving : words.value.move
  return props.busy ? words.value.copying : words.value.copy
})
const blocked = computed(() => props.busy || props.checking || !props.preview || !!problem.value)

const field = useTemplateRef('field')
onMounted(() => field.value?.select())

function edit(next: string): void {
  name.value = next
  edited.value = true
}

function submit(): void {
  if (blocked.value) return
  edited.value = false
  emit('submit', name.value.trim(), group.value || undefined)
}

function cancel(): void {
  if (!props.busy) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog whiteboard-transfer"
    aria-labelledby="whiteboard-transfer-title"
    :busy="busy"
    @close="cancel"
  >
    <header class="dialog-heading">
      <h1 id="whiteboard-transfer-title">{{ title }}</h1>
      <button type="button" class="button quiet close" :aria-label="words.close" :disabled="busy" @click="cancel">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <p class="route">{{ words.route(scopes[request.from], scopes[request.to]) }}</p>
        <p class="target">{{ targetPath }}</p>
        <label class="field">
          <span class="caption">{{ words.name }}</span>
          <input
            ref="field"
            :value="name"
            type="text"
            :maxlength="MAX_WHITEBOARD_NAME"
            autocomplete="off"
            spellcheck="false"
            :readonly="busy"
            :aria-invalid="!!message || undefined"
            :aria-describedby="message ? 'whiteboard-transfer-problem' : undefined"
            @input="edit(($event.target as HTMLInputElement).value)"
          />
        </label>
        <label class="field">
          <span class="caption">{{ words.group }}</span>
          <select v-model="group" :disabled="busy">
            <option value="">{{ t.whiteboards.ungrouped }}</option>
            <option v-for="choice in choices" :key="choice.id" :value="choice.id">{{ choice.path }}</option>
          </select>
        </label>
        <WhiteboardCarriedPreview :preview="preview" :checking="checking" :label="words.preview" />
        <p v-if="request.move" class="removal">{{ words.removal(request.board.name, scopes[request.from]) }}</p>
        <p v-if="message" id="whiteboard-transfer-problem" class="failure" role="alert">{{ message }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="busy" @click="cancel">
          {{ words.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary confirm" :disabled="blocked">
          {{ confirm }}
          <kbd v-if="!busy">Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css; die Felder: `form-dialog` in styles/forms.css. */
.whiteboard-transfer {
  width: min(500px, calc(100vw - 24px));
  overflow: auto;
}

.fields {
  display: grid;
  gap: 11px;
  padding: 14px 16px;
}

input,
select {
  width: 100%;
}

.route,
.removal {
  margin: 0;
}

.target {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.failure {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}
</style>
