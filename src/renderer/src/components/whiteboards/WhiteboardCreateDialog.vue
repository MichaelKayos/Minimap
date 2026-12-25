<script setup lang="ts">
/**
 * „Neues Whiteboard“ (whiteboard-canvas/02, Spec Entscheidungen 2, 3 und 32; Clickdummy `create`):
 * Name und Ziel im Bereich, der beim Öffnen gewählt war. Das Ziel steht vor dem Erstellen da,
 * ein leerer, ungültiger oder im Bereich vergebener Name sperrt „Erstellen“. Abbruch schreibt
 * nichts, eine Kollision im Hauptprozess überschreibt nichts; der Name bleibt dann stehen.
 * Darunter Gruppe und Vorlage mit Vorschau (whiteboard-vorlagen/02, `WhiteboardCreateTemplate`);
 * „Erstellen“ wartet auf diese Vorschau und zeigt sie neu, wenn die Kopie inzwischen anderes ergäbe;
 * fehlt die Vorlage beim Erstellen, steht die Auswahl wieder auf leer, Name und Gruppe bleiben.
 * Import (whiteboard-vorlagen/07) kommt als weiteres Feld dazu.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import type { WhiteboardScope } from '../../../../shared/contract/whiteboard-library'
import { fileProblemText, type FileProblem } from '../../../../shared/file-problem'
import { boardNameProblem, boardTarget } from '../../../../shared/whiteboards/board-name'
import { useMessages } from '../../composables/use-i18n'
import { useWhiteboardCreateChoice } from '../../composables/use-whiteboard-create-choice'
import { useWhiteboardCreateStore } from '../../stores/whiteboard-create'
import { useWhiteboardLibraryStore } from '../../stores/whiteboard-library'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import WhiteboardCreateTemplate from './WhiteboardCreateTemplate.vue'

const props = defineProps<{ scope: WhiteboardScope; template?: string | undefined }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const library = useWhiteboardLibraryStore()
const creator = useWhiteboardCreateStore()
const choice = useWhiteboardCreateChoice(() => props.scope, props.template)

const name = ref('')
const pending = ref(false)
const failure = ref<FileProblem>()
/** Angelegt: Der Fokus bleibt nicht am Auslöser (dem Plus der Seitenleiste), die Tasten gelten dem neuen Board. */
const created = ref(false)

/** Der Bereich, so weit geladen; den Rest prüft der Hauptprozess. */
const loaded = computed(() => (library.library?.scope === props.scope ? library.library : undefined))
const existing = computed(() => loaded.value?.boards.map((board) => board.path) ?? [])
const problem = computed(() => boardNameProblem(loaded.value?.folder, name.value, existing.value))
const target = computed(() => boardTarget(loaded.value?.folder, name.value))
const message = computed(() => {
  const text = t.value.whiteboardCreate.problem
  if (failure.value)
    return failure.value.reason === 'exists' ? text.exists : fileProblemText(failure.value, t.value.failures.file)
  return problem.value === 'invalid' || problem.value === 'exists' ? text[problem.value] : ''
})

const blocked = computed(() => pending.value || !!problem.value || choice.waiting.value)

const field = useTemplateRef('field')
onMounted(() => field.value?.focus())

function edit(next: string): void {
  name.value = next
  failure.value = undefined
}

async function submit(): Promise<void> {
  if (blocked.value) return
  pending.value = true
  choice.problem.value = undefined
  const result = await creator.create({
    scope: props.scope,
    name: name.value.trim(),
    template: choice.chosenTemplate.value,
    group: choice.chosenGroup.value
  })
  pending.value = false
  if (result === 'gone' || result === 'changed') {
    failure.value = undefined
    return result === 'gone' ? choice.forget() : choice.reload()
  }
  failure.value = result
  if (failure.value) return
  created.value = true
  // `ModalDialog` liest `return-focus` erst beim Abbau; im selben Zug wie `close` käme der Wechsel dort nicht mehr an.
  await nextTick()
  emit('close')
}

/** Während des Anlegens bleibt der Dialog, damit das Ergebnis ankommt. */
function cancel(): void {
  if (!pending.value) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog whiteboard-create"
    aria-labelledby="whiteboard-create-title"
    :busy="pending"
    :return-focus="!created"
    @close="cancel"
  >
    <header class="dialog-heading">
      <h1 id="whiteboard-create-title">{{ t.whiteboardCreate.title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.whiteboardCreate.close"
        :disabled="pending"
        @click="cancel"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ t.whiteboardCreate.name }}</span>
          <input
            ref="field"
            :value="name"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :readonly="pending"
            :aria-invalid="!!message || undefined"
            :aria-describedby="message ? 'whiteboard-create-problem' : undefined"
            @input="edit(($event.target as HTMLInputElement).value)"
          />
        </label>
        <div class="target">
          <span class="caption">{{ t.whiteboardCreate.target }}</span>
          <span class="target-value">
            <!-- Ein Leerzeichen zwischen Bereich und Pfad, auch für Screenreader. -->
            <span class="target-scope">{{ t.whiteboards.scope[scope] }}</span> <code
              v-if="target"
              class="target-path"
              >{{ target }}</code
            >
          </span>
        </div>
        <p v-if="message" id="whiteboard-create-problem" class="failure" role="alert">{{ message }}</p>
        <label v-if="choice.groups.value.length > 0" class="field">
          <span class="caption">{{ t.whiteboardCreate.group }}</span>
          <select v-model="choice.group.value" :disabled="pending">
            <option :value="''">{{ t.whiteboards.ungrouped }}</option>
            <option v-for="group in choice.groups.value" :key="group.id" :value="group.id">{{ group.path }}</option>
          </select>
        </label>
        <WhiteboardCreateTemplate :choice="choice" :disabled="pending" />
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="pending" @click="cancel">
          {{ t.whiteboardCreate.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary confirm" :disabled="blocked">
          {{ pending ? t.whiteboardCreate.creating : t.whiteboardCreate.create }}
          <kbd v-if="!pending">Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css; das Feld: `form-dialog` in styles/forms.css. */
.whiteboard-create {
  width: min(470px, calc(100vw - 24px));
  overflow: auto;
}

.fields {
  display: grid;
  gap: 11px;
  padding: 14px 16px;
}

/* Aussehen des Felds: styles/fields.css. */
input,
select {
  width: 100%;
}

.target {
  display: grid;
  gap: 4px;
}

.target-value {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
  min-width: 0;
}

.target-path {
  color: var(--muted);
  overflow-wrap: anywhere;
}

.failure {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}
</style>
