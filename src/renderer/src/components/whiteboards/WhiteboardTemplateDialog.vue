<script setup lang="ts">
/**
 * Die Dialoge der Vorlagen (whiteboard-vorlagen/01; Clickdummy „Als Vorlage sichern“, „Vorlage
 * umbenennen“): Sichern und Umbenennen fragen nur den Namen, im Bereich,
 * der gewählt ist. Sichern zeigt dazu die Vorlage, wie sie entstünde, mit den Bezügen, die darin neutral werden, und
 * wartet auf diese Vorschau. Ein leerer, ungültiger oder vergebener Name sperrt den Knopf. Abbruch schickt
 * nichts; ein Grund des Hauptprozesses steht im Dialog. Entfernen fragt über `dialogs.confirm`.
 */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { WhiteboardScope } from '../../../../shared/contract/whiteboard-library'
import { newTemplatePath, templateNameTaken } from '../../../../shared/whiteboards/template-path'
import type { TemplateRequest } from '../../composables/use-whiteboard-templates'
import type { TransferPreview } from '../../composables/use-whiteboard-transfer'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import WhiteboardCarriedPreview from './WhiteboardCarriedPreview.vue'

const props = defineProps<{
  request: TemplateRequest
  scope: WhiteboardScope
  templates: readonly { id: string; name: string }[]
  /** Die Vorlage, wie Sichern sie anlegte; beim Umbenennen keine. */
  preview: TransferPreview | undefined
  checking: boolean
  busy: boolean
  error: string
}>()
const emit = defineEmits<{ close: []; submit: [name: string] }>()
const t = useMessages()

const name = ref(props.request.kind === 'save' ? props.request.board.name : props.request.template.name)
const edited = ref(false)

/** Der Grund im Feld, bevor etwas geschickt wird; leer sperrt nur. */
const problem = computed<'empty' | 'invalid' | 'taken' | undefined>(() => {
  if (!name.value.trim()) return 'empty'
  if (props.request.kind === 'save' && newTemplatePath(props.scope, name.value) === undefined) return 'invalid'
  const own = props.request.kind === 'rename' ? props.request.template.id : undefined
  return templateNameTaken(props.templates, name.value, own) ? 'taken' : undefined
})
const message = computed(() => {
  if (props.error && !edited.value) return props.error
  return problem.value && problem.value !== 'empty' ? t.value.whiteboardTemplates.problem[problem.value] : ''
})

const title = computed(() =>
  props.request.kind === 'save' ? t.value.whiteboardTemplates.saveTitle : t.value.whiteboardTemplates.renameTitle
)
const confirm = computed(() => {
  const words = t.value.whiteboardTemplates
  if (props.request.kind === 'save') return props.busy ? words.saving : words.save
  return props.busy ? words.renaming : words.rename
})

const saving = computed(() => props.request.kind === 'save')
const blocked = computed(() => props.busy || !!problem.value || (saving.value && (props.checking || !props.preview)))

const field = useTemplateRef('field')
onMounted(() => field.value?.select())

function edit(next: string): void {
  name.value = next
  edited.value = true
}

function submit(): void {
  if (blocked.value) return
  edited.value = false
  emit('submit', name.value.trim())
}

function cancel(): void {
  if (!props.busy) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog whiteboard-template"
    aria-labelledby="whiteboard-template-title"
    :busy="busy"
    @close="cancel"
  >
    <header class="dialog-heading">
      <h1 id="whiteboard-template-title">{{ title }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.whiteboardTemplates.close"
        :disabled="busy"
        @click="cancel"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <p class="scope">{{ t.whiteboards.scope[scope] }}</p>
        <label class="field">
          <span class="caption">{{ t.whiteboardTemplates.name }}</span>
          <input
            ref="field"
            :value="name"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :readonly="busy"
            :aria-invalid="!!message || undefined"
            :aria-describedby="message ? 'whiteboard-template-problem' : undefined"
            @input="edit(($event.target as HTMLInputElement).value)"
          />
        </label>
        <WhiteboardCarriedPreview
          v-if="saving"
          :preview="preview"
          :checking="checking"
          :label="t.whiteboardTemplates.preview"
        />
        <p v-if="message" id="whiteboard-template-problem" class="failure" role="alert">{{ message }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="busy" @click="cancel">
          {{ t.whiteboardTemplates.cancel }} <kbd>Esc</kbd>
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
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css; das Feld: `form-dialog` in styles/forms.css. */
.whiteboard-template {
  width: min(470px, calc(100vw - 24px));
  overflow: auto;
}

.fields {
  display: grid;
  gap: 11px;
  padding: 14px 16px;
}

input {
  width: 100%;
}

.scope {
  margin: 0;
  color: var(--muted);
}

.failure {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}
</style>
