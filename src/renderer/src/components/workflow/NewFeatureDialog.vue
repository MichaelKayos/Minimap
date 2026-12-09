<script setup lang="ts">
/**
 * „Neues Feature“: Name, Ordnername und Beschreibung; legt spec.md und issues/
 * an. Mit dem Haken „Gleich eine Session starten“ (Vorgabe aus der
 * Konfiguration) kommt das Ticket „Erstes Konzept“ dazu, und gleich startet
 * eine Session daran, mit der Standard-Vorlage für „Neues Feature“; der
 * Pfeil am Knopf „Anlegen + <Vorlage>“ wählt eine andere (session-templates/05).
 */
import { computed, ref } from 'vue'
import type { CreateResult } from '../../../../shared/workflow/model'
import { firstTickets, type PromptSubject } from '../../../../shared/workflow/prompt'
import { api } from '../../app/api'
import { currentLanguage, useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import { useWorkflowStore, type TemplateChoice } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import { createAltSubmit } from './alt-submit'
import ConfigDiscardConfirm from './ConfigDiscardConfirm.vue'
import { epicChoiceReady, isNewEpic, noEpicChoice, usableEpic, type EpicChoice } from './epic-field'
import EpicField from './EpicField.vue'
import {
  canCreateFeature, createFeatureRequest, featureFailure, featureSubject, offersComplete, resultPath as pathOf, shownSlug as slugOf, slugProblemOf, typedAnything
} from './new-feature-form'
import StartSessionToggle from './StartSessionToggle.vue'
import { useStartupStore } from '../../stores/startup'
import TemplateSplitButton from './TemplateSplitButton.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

const title = ref('')
const slug = ref('')
const slugEdited = ref(false)
const description = ref('')
const busy = ref(false)
const problem = ref<string>()
/**
 * Das Epic (workflow-board/50): im geöffneten Epic oder über „Neues Feature darin“
 * vorbelegt. „Neues Epic …“ legt es erst an, wenn das Feature angelegt wird.
 */
const epic = ref<EpicChoice>(noEpicChoice(usableEpic(workflow.newFeatureEpic ?? (workflow.view === 'features' ? workflow.backEpic?.id : undefined))))
const epicInvalid = ref(false)
/** Das Epic, das dieser Dialog angelegt hat, solange das Feature noch nicht geschrieben ist: Wer abbricht, nimmt es wieder heraus. */
const madeEpic = ref<string>()
/** Nach einem Teilzustand: Fehlendes ergänzen, ohne Vorhandenes zu ändern. */
const offerComplete = ref(false)
/** Vorgabe aus der Konfiguration; gilt nur für dieses Feature. */
const startSession = ref(!!workflow.config?.featureSession)
/** Was gilt: Ohne bereites Claude Code startet keine Session (app-rahmen/32). */
const startup = useStartupStore()
const startNow = computed(() => startSession.value && !startup.sessionBlock)

/* Getippte Eingaben gehen nicht ohne Rückfrage verloren: Esc, × und Abbrechen fragen erst. */
const confirming = ref(false)
const fields = computed(() => ({ title: title.value, slug: slug.value, slugEdited: slugEdited.value, description: description.value }))
const typed = computed(() => typedAnything(fields.value) || (isNewEpic(epic.value) && !!epic.value.title.trim()))

/** Schließen ohne geschriebenes Feature: ein dafür angelegtes, noch leeres Epic geht wieder. */
function leave(): void {
  if (madeEpic.value) void workflow.epicWork.discardEmptyEpic(madeEpic.value)
  emit('close')
}

function requestClose(): void {
  if ((!typed.value && !madeEpic.value) || busy.value) return leave()
  confirming.value = !confirming.value
}

const root = computed(() => workflow.config?.root ?? workflow.snapshot?.root ?? '')
const shownSlug = computed(() => slugOf(fields.value))
const resultPath = computed(() => pathOf(root.value, shownSlug.value))
const slugProblem = computed(() => {
  const found = slugProblemOf(shownSlug.value)
  return found && (found === 'invalid' ? t.value.workflow.newFeature.invalidName : t.value.workflow.newFeature.reserved)
})

const template = computed(() => workflow.defaultTemplate('new-feature'))
const canCreate = computed(() => canCreateFeature(fields.value, busy.value))
const slugHint = computed(() => slugProblem.value ?? t.value.workflow.newFeature.slugHint)
const sessionHint = computed(() => (startNow.value ? t.value.workflow.newFeature.startSessionHint : t.value.workflow.newFeature.hint))
// Mit Haken und Standard-Vorlage ist der Knopf „Anlegen + <Vorlage>“.
const withTemplate = computed(() => startNow.value && !!template.value)
const picker = computed(() => t.value.workflow.templates.picker)
const templateName = computed(() => template.value?.name ?? '')
/** Für die Vorschau: das Feature, wie es entstehen wird, mit dem Ticket „Erstes Konzept“. */
const subject = (): PromptSubject => featureSubject(root.value, fields.value, firstTickets[currentLanguage()].title)

function editSlug(event: Event): void {
  slug.value = (event.target as HTMLInputElement).value
  slugEdited.value = !!slug.value
  offerComplete.value = false
}

function describe(result: Exclude<CreateResult, { kind: 'created' }>): string {
  const text = t.value.workflow.newFeature
  const failure = featureFailure(result)
  switch (failure.kind) {
    case 'exists': return text.exists
    case 'reserved': return text.reserved
    case 'invalidRoot': return text.invalidRoot
    case 'invalidName': return text.invalidName
    case 'partial': return `${t.value.workflow.ticket.writeFailed(failure.message)} ${text.partial(failure.created)}`
  }
}

/**
 * `choice` kommt aus der Auswahl der Vorlage; ohne sie startet (mit Haken)
 * die Standard-Vorlage. Ein unveränderter Text wird erst mit den wirklichen
 * Pfaden gefüllt, ein geänderter gilt wörtlich.
 */
/** Alt+Klick auf „Anlegen + …“ (session-templates/11): wie in „Neues Ticket“, siehe dort. */
const alt = createAltSubmit()
async function create(complete = false, picked?: TemplateChoice): Promise<void> {
  const choice = picked ?? (alt.take() ? workflow.optionsChoice('new-feature') : undefined)
  if (!canCreate.value) return
  if (!epicChoiceReady(epic.value)) {
    epicInvalid.value = true
    return
  }
  busy.value = true
  problem.value = undefined
  try {
    let epicId = epic.value.value
    if (isNewEpic(epic.value)) {
      const added = await workflow.epicWork.addEpic(epic.value.title, epic.value.description)
      if (!added.ok) {
        problem.value = added.message
        return
      }
      // Scheitert das Anlegen des Features danach, bleibt das Epic gewählt: Ein zweiter Versuch legt kein zweites an.
      epicId = added.id
      madeEpic.value = added.id
      epic.value = noEpicChoice(added.id)
    }
    const result = await api.workflow.createFeature(createFeatureRequest(fields.value, complete, startNow.value, epicId))
    if (result.kind === 'created') {
      // Hat man nach dem Fehler ein anderes Epic gewählt, bleibt das angelegte leer: raus damit.
      if (madeEpic.value && madeEpic.value !== epicId) void workflow.epicWork.discardEmptyEpic(madeEpic.value)
      madeEpic.value = undefined
      emit('close')
      workflow.openCreatedFeature(shownSlug.value)
      void workflow.startFeatureSession({
        title: title.value.trim(), path: result.path, description: description.value.trim(), ticket: result.ticket, startSession: startNow.value, choice
      })
      return
    }
    problem.value = describe(result)
    offerComplete.value = offersComplete(result)
  } catch (error) {
    problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.newFeature.title" :busy="busy" @close="requestClose" @submit="create()">
    <label class="field">
      <span class="caption">{{ t.workflow.newFeature.name }}</span>
      <input v-model="title" type="text" maxlength="80" required autofocus @input="offerComplete = false; confirming = false" />
    </label>
    <label class="field">
      <span class="caption">{{ t.workflow.newFeature.slug }}</span>
      <input
        :value="shownSlug"
        type="text"
        maxlength="40"
        spellcheck="false"
        required
        :aria-invalid="!!slugProblem"
        aria-describedby="feature-slug-hint feature-result"
        @input="editSlug"
      />
      <small id="feature-slug-hint">{{ slugHint }}</small>
    </label>
    <div class="field">
      <span class="caption">{{ t.workflow.newFeature.result }}</span>
      <p id="feature-result" class="path">{{ resultPath }}</p>
    </div>
    <label class="field">
      <span class="caption">{{ t.workflow.newFeature.description }} <small>{{ t.workflow.newTicket.optional }}</small></span>
      <textarea v-model="description" rows="3" maxlength="2000" @input="confirming = false"></textarea>
    </label>
    <EpicField v-if="workflow.config" v-model="epic" :invalid="epicInvalid && !epicChoiceReady(epic)" />
    <StartSessionToggle
      v-model="startSession"
      :label="t.workflow.newFeature.startSession"
      :hint="sessionHint"
      hint-id="feature-session-hint"
    />
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions="{ keys }">
      <ConfigDiscardConfirm v-if="confirming" @keep="confirming = false" @discard="leave" />
      <template v-else>
        <!-- Eine Nebenaktion steht links abseits (DESIGN.md, Dialoge). -->
        <button v-if="offerComplete" type="button" class="button side-action" :disabled="busy" @click="create(true)">
          {{ t.workflow.newFeature.complete }}
        </button>
        <button type="button" class="button quiet" :disabled="busy" @click="requestClose">{{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
        <TemplateSplitButton
          v-if="withTemplate"
          entry="new-feature"
          :subject="subject"
          arrow-class="button primary"
          :disabled="!canCreate"
          :context="picker.forNewFeature(title.trim())"
          :start-label="picker.createAndStart"
          :options-label="picker.createWithOptions"
          @start="(choice) => create(false, choice)"
        >
          <button
            type="submit"
            class="button primary main"
            :disabled="!canCreate"
            :title="`${picker.startWith(templateName)}. ${picker.altHint}`"
            @click="(event: MouseEvent) => alt.mark(event)"
          >
            <AppIcon name="play" /> {{ picker.createWith(templateName) }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
          </button>
        </TemplateSplitButton>
        <button v-else type="submit" class="button primary" :disabled="!canCreate">
          <AppIcon name="folder" /> {{ t.workflow.newFeature.create }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
        </button>
      </template>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.side-action {
  margin-inline-end: auto;
}
</style>
