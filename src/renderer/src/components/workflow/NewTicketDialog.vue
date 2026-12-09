<script setup lang="ts">
/**
 * „Neues Ticket“ im Board: Titel, Typ, Beschreibung. Nummer und Status vergibt
 * der Hauptprozess. Mit `bug` ist es „Neuer Bug“: Typ `bug`, dazu was
 * passiert, was passieren sollte und die Schritte zum Nachstellen, dazu
 * Bilder: eingefügt, auf „Was passiert“ gezogen oder ausgewählt (workflow-board/42).
 * Mit dem Haken „Session starten“ ist der Knopf ein Split-Button: „Anlegen +
 * <Standard-Vorlage>“, der Pfeil wählt eine andere Vorlage (session-templates/05).
 */
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { ticketTypes } from '../../../../shared/workflow/model'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import type { PromptSubject } from '../../../../shared/workflow/prompt'
import { useStartupStore } from '../../stores/startup'
import { useWorkflowStore, type TemplateChoice } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import { createAltSubmit } from './alt-submit'
import { createProblem, createTicketRequest, missingFields, startedTyping, submitLabelKind, ticketResultPath } from './new-ticket-form'
import NewTicketImages, { type NewTicketImage } from './NewTicketImages.vue'
import TemplateSplitButton from './TemplateSplitButton.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ bug?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

const title = ref('')
const type = ref<string>(props.bug ? 'bug' : 'task')
const description = ref('')
const actual = ref('')
const expected = ref('')
const steps = ref('')
// Flach: Die Bytes bleiben `Uint8Array`, ohne reaktive Hülle.
const images = shallowRef<NewTicketImage[]>([])
const imageField = useTemplateRef('imageField')
// Bugs entstehen über „Neuer Bug“ mit ihren eigenen Feldern.
const types = ticketTypes.filter((value) => value !== 'bug')
const text = computed(() => (props.bug ? t.value.workflow.newBug : t.value.workflow.newTicket))
const fields = computed(() => ({ title: title.value, type: type.value, description: description.value, actual: actual.value, expected: expected.value, steps: steps.value }))
// Ein Bug braucht außer dem Titel nur, was passiert.
const missing = computed(() => missingFields(fields.value, !!props.bug).map((field) => (field === 'title' ? t.value.workflow.newTicket.name : t.value.workflow.newBug.actual)))
const ready = computed(() => missing.value.length === 0)
// Erst wenn schon etwas eingetragen ist, sagt der Fuß, was noch fehlt.
const started = computed(() => startedTyping(fields.value))
const busy = ref(false)
// Letzte Wahl in diesem Dialog (Ticket und Bug getrennt), sonst die Ordner-Einstellung (workflow-board/39).
const sessionKind = props.bug ? 'bug' : 'ticket'
const startSession = ref(workflow.sessionDefault(sessionKind))
/** Was gilt und was der Haken zeigt: Ohne bereites Claude Code ist er aus und leer (app-rahmen/32). */
const startup = useStartupStore()
const startNow = computed({
  get: () => startSession.value && !startup.sessionBlock,
  set: (value: boolean) => (startSession.value = value)
})
const problem = ref<string>()
/** Die Datei, wie der Hauptprozess sie benennt: nächste Nummer und Titel (write.ts). */
const result = computed(() => ticketResultPath(workflow.feature?.path, workflow.featureTickets.map((ticket) => ticket.number), title.value))
const entry = props.bug ? 'new-bug' : 'new-ticket'
const template = computed(() => workflow.defaultTemplate(entry))
const submitLabel = computed(() => {
  const kind = submitLabelKind(busy.value, startNow.value, !!template.value)
  return kind === 'busy' ? t.value.workflow.newTicket.busy : kind === 'template' ? t.value.workflow.templates.picker.createWith(template.value!.name) : text.value.create
})
// Für die Knöpfe im Fuß: gesperrt, solange etwas fehlt; der Hinweis dazu erst nach der ersten Eingabe.
const blocked = computed(() => busy.value || !ready.value)
const missingShown = computed(() => started.value && !ready.value)
const describedBy = computed(() => (missingShown.value ? 'new-ticket-missing' : undefined))
const missingText = computed(() => t.value.workflow.newTicket.missing(missing.value))
const withTemplate = computed(() => startNow.value && !!template.value)
const picker = computed(() => t.value.workflow.templates.picker)
const pickerContext = computed(() => (props.bug ? picker.value.forNewBug : picker.value.forNewTicket))
const templateTitle = computed(() => (ready.value
  ? `${picker.value.startWith(template.value?.name ?? '')}. ${picker.value.altHint}`
  : missingText.value))
const submitTitle = computed(() => (ready.value ? undefined : missingText.value))
const submitIcon = computed<'bug' | 'plus'>(() =>(props.bug ? 'bug' : 'plus'))
function paste(event: ClipboardEvent): void {
  if (props.bug) imageField.value?.paste(event)
}
/** Für die Vorschau: das Ticket, wie es entstehen wird (Pfad, Typ, Triage). */
const subject = (): PromptSubject => ({
  kind: 'ticket',
  ticket: { path: result.value, type: props.bug ? 'bug' : type.value, status: 'needs-triage', stage: '', references: [] },
  feature: workflow.feature
})

/**
 * Legt das Ticket an. `choice` kommt aus der Auswahl der Vorlage; ohne sie
 * startet (mit Haken) die Standard-Vorlage. Ein unveränderter Text wird erst
 * mit dem wirklichen Ticket gefüllt, ein geänderter gilt wörtlich.
 */
/**
 * Alt+Klick auf „Anlegen + …“ (session-templates/11): Der Klick kommt vor dem
 * Abschicken und merkt sich die Taste; `create` öffnet dann nach dem Anlegen den
 * Dialog „Neue Session“ mit der Standard-Vorlage statt gleich zu starten.
 */
const alt = createAltSubmit()
async function create(picked?: TemplateChoice): Promise<void> {
  const choice = picked ?? (alt.take() ? workflow.optionsChoice(entry) : undefined)
  const feature = workflow.featureId
  if (busy.value || !feature || !ready.value) return
  busy.value = true
  problem.value = undefined
  workflow.rememberSessionChoice(sessionKind, startSession.value)
  try {
    // Die Bytes stammen aus `File.arrayBuffer()`, also aus einem gewöhnlichen ArrayBuffer.
    const pictures = images.value.map(({ image }) => ({ type: image.type, data: image.data as Uint8Array<ArrayBuffer> }))
    const result = await api.workflow.createTicket(createTicketRequest(feature, fields.value, !!props.bug, pictures))
    if (result.kind === 'created') {
      emit('close')
      // Der Hinweis steht im Ticket, nicht in der Ecke: Dort läge er über „Session starten“.
      // Mit Haken startet gleich eine Session am neuen Ticket und kommt ins Vollbild (workflow-board/53).
      workflow.openCreated(result.path, text.value.created(result.path), startNow.value ? { entry, choice } : undefined)
      return
    }
    problem.value = createProblem(result, t.value.workflow)
  } catch (error) {
    problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="text.title" :busy="busy" @close="emit('close')" @submit="create()" @paste="paste">
    <label class="field">
      <span class="caption">{{ t.workflow.newTicket.name }}</span>
      <input v-model="title" type="text" maxlength="200" required autofocus aria-describedby="new-ticket-result" />
    </label>
    <div class="field">
      <span class="caption">{{ t.workflow.newTicket.result }}</span>
      <p id="new-ticket-result" class="path">{{ result }}</p>
    </div>
    <template v-if="bug">
      <NewTicketImages ref="imageField" v-model="images" hint-id="new-bug-images-hint" :disabled="busy">
        <label class="field">
          <span class="caption">{{ t.workflow.newBug.actual }}</span>
          <textarea v-model="actual" rows="3" maxlength="5000" required aria-describedby="new-bug-images-hint"></textarea>
        </label>
      </NewTicketImages>
      <label class="field">
        <span class="caption">{{ t.workflow.newBug.expected }} <small>{{ t.workflow.newTicket.optional }}</small></span>
        <textarea v-model="expected" rows="2" maxlength="5000"></textarea>
      </label>
      <label class="field">
        <span class="caption">{{ t.workflow.newBug.steps }} <small>{{ t.workflow.newTicket.optional }}</small></span>
        <textarea v-model="steps" rows="4" maxlength="5000" :placeholder="t.workflow.newBug.stepsPlaceholder"></textarea>
      </label>
    </template>
    <template v-else>
      <label class="field">
        <span class="caption">{{ t.workflow.newTicket.type }}</span>
        <select v-model="type" aria-describedby="new-ticket-type-hint">
          <option v-for="value in types" :key="value" :value="value">{{ workflow.typeName(value) }}</option>
        </select>
        <small id="new-ticket-type-hint">{{ t.workflow.newTicket.typeHints[type] }}</small>
      </label>
      <label class="field">
        <span class="caption">{{ t.workflow.newTicket.description }} <small>{{ t.workflow.newTicket.optional }}</small></span>
        <textarea v-model="description" rows="4" maxlength="5000"></textarea>
      </label>
    </template>
    <p class="hint">{{ text.hint(workflow.columnTitle(workflow.inboxColumn ?? '')) }}</p>
    <label class="toggle">
      <input v-model="startNow" type="checkbox" :disabled="!!startup.sessionBlock" />
      {{ t.workflow.newTicket.startSession }}
    </label>
    <p v-if="startup.sessionBlockText" class="hint">{{ startup.sessionBlockText }}</p>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions="{ keys }">
      <p v-if="missingShown" id="new-ticket-missing" class="dialog-note">{{ missingText }}</p>
      <button type="button" class="button quiet" :disabled="busy" @click="emit('close')">{{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
      <TemplateSplitButton
        v-if="withTemplate"
        :entry="entry"
        :subject="subject"
        arrow-class="button primary"
        :disabled="blocked"
        :context="pickerContext"
        :start-label="picker.createAndStart"
        :options-label="picker.createWithOptions"
        @start="create"
      >
        <button
          type="submit"
          class="button primary main"
          :disabled="blocked"
          :title="templateTitle"
          :aria-describedby="describedBy"
          @click="(event: MouseEvent) => alt.mark(event)"
        >
          <AppIcon name="play" /> {{ submitLabel }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
        </button>
      </TemplateSplitButton>
      <button
        v-else
        type="submit"
        class="button primary"
        :disabled="blocked"
        :title="submitTitle"
        :aria-describedby="describedBy"
      >
        <AppIcon :name="submitIcon" /> {{ submitLabel }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>
