<script setup lang="ts">
/**
 * Einen Arbeitsstand anlegen (M15, Tickets 53, 54, 57; Clickdummy `create`) als Dialog: Name,
 * Vorlage, optional Ziel und ein Ticket, Feature oder Branch. Die Vorlage bestimmt Abschnitte,
 * Reihenfolge und Anfangsrechte; das Ziel wird der erste Eintrag im Abschnitt „Ziel und
 * Beschreibung“; das Feld darunter wird die erste Verknüpfung (`refFromInput`). Enter legt an, Esc
 * bricht ab. Nach dem Anlegen öffnet sich der Stand im Editor. Scheitert das Anlegen, bleibt alles
 * stehen, und der Grund steht als Wort darunter.
 */
import { computed, ref, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import { useWorkContextsStore } from '../../stores/work-contexts'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { linkLabel, refFromInput } from '../../work-contexts/links'
import { ENTRY_LIMITS } from '../../../../shared/work-contexts/entries'
import { LINK_LIMITS } from '../../../../shared/work-contexts/links'
import { WORK_CONTEXT_LIMITS } from '../../../../shared/work-contexts/model'
import { TEMPLATES, type TemplateId } from '../../../../shared/work-contexts/templates'
import { usePluginStates } from '../../composables/use-plugin-states'
import PrComposer from '../pull-requests/PrComposer.vue'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const emit = defineEmits<{ created: [id: string]; cancel: [] }>()

const t = useMessages()
const contexts = useWorkContextsStore()
const lifecycle = useWorkContextLifecycleStore()
const board = useWorkflowStateStore()
const titleId = useId()
const listId = useId()
const name = ref('')
const template = ref<TemplateId>('feature')
const goal = ref('')
const reference = ref('')
const words = computed(() => t.value.workContextStructure)
const { running } = usePluginStates()
const withPr = ref(false)
const busy = ref(false)
const failed = ref<string>()
const link = computed(() => refFromInput(reference.value, board))
const badRef = computed(() => !!reference.value.trim() && !link.value)
const ready = computed(() => !!name.value.trim() && !badRef.value && !busy.value)
/** Tickets und Features des Boards zur Wahl, mit dem Namen, den auch die Zeile im Editor zeigt. */
const suggestions = computed(() => [
  ...board.tickets.map((item) => linkLabel({ kind: 'ticket', ref: item.path }, board)),
  ...board.features.map((item) => item.title)
])

const switchMode = computed(() =>
  withPr.value ? t.value.workContexts.prDraft.manual : t.value.workContexts.prDraft.withPr
)
const invalidName = computed(() => !!failed.value)
async function submit(): Promise<void> {
  if (!ready.value) return
  busy.value = true
  failed.value = undefined
  const text = goal.value.trim()
  const entries = text ? [{ id: crypto.randomUUID(), section: 'goal', text }] : []
  const created = await contexts.create(name.value.trim(), entries, template.value)
  if (created && link.value) await lifecycle.link(created.id, link.value)
  busy.value = false
  if (created) emit('created', created.id)
  else failed.value = contexts.problem ? t.value.workContexts.problems[contexts.problem.reason] : undefined
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog work-context-create"
    :aria-labelledby="titleId"
    :busy="busy"
    return-focus
    @close="emit('cancel')"
  >
    <header class="dialog-heading">
      <h1 :id="titleId">{{ t.workContexts.create }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        :disabled="busy"
        @click="emit('cancel')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div v-if="running.has('pull-requests')" class="fields">
      <button class="button" type="button" @click="withPr = !withPr">
        {{ switchMode }}
      </button>
      <PrComposer v-if="withPr" new-context @started="(id) => emit('created', id)" @cancel="emit('cancel')" />
    </div>
    <form v-if="!withPr" @submit.prevent="submit">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ t.workContexts.name }}</span>
          <input
            v-model="name"
            type="text"
            autofocus
            :maxlength="WORK_CONTEXT_LIMITS.title"
            :aria-invalid="invalidName"
          />
        </label>
        <label class="field">
          <span class="caption">{{ words.template }}</span>
          <select v-model="template">
            <option v-for="id in TEMPLATES" :key="id" :value="id">{{ words.templates[id] }}</option>
          </select>
        </label>
        <label class="field">
          <span class="caption">{{ words.goal }}</span>
          <textarea v-model="goal" rows="3" :maxlength="ENTRY_LIMITS.text" />
        </label>
        <label class="field">
          <span class="caption">{{ t.workContexts.ref }}</span>
          <input v-model="reference" type="text" :list="listId" :maxlength="LINK_LIMITS.ref" :aria-invalid="badRef" />
          <datalist :id="listId">
            <option v-for="item in suggestions" :key="item" :value="item" />
          </datalist>
        </label>
        <p v-if="failed" class="failed" role="status">{{ failed }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="busy" @click="emit('cancel')">
          {{ t.workContexts.cancel }}
        </button>
        <button type="submit" class="button primary" :disabled="!ready">{{ t.workContexts.add }}</button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css; die Felder: `form-dialog` in styles/forms.css. */
.work-context-create {
  width: min(470px, calc(100vw - 24px));
  overflow: auto;
}

.fields {
  display: grid;
  gap: 11px;
  padding: 14px 16px;
}

.fields :is(input, select, textarea) {
  width: 100%;
}

.fields textarea {
  resize: vertical;
}

.failed {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}
</style>
