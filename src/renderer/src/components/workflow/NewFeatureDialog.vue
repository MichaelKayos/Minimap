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
import { useCreateStart } from '../../composables/use-create-start'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { errorText } from '../../errors/readable-error'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import type { TemplateChoice } from '../../workflow/template-picker'
import AppIcon from '../ui/AppIcon.vue'
import ConfigDiscardConfirm from './ConfigDiscardConfirm.vue'
import { epicChoiceReady, isNewEpic, noEpicChoice, usableEpic, type EpicChoice } from '../../workflow/epic-field'
import EpicField from './EpicField.vue'
import {
  canCreateFeature,
  createFeatureRequest,
  featureFailure,
  featureSubject,
  offersComplete,
  resultPath as pathOf,
  shownSlug as slugOf,
  slugProblemOf,
  typedAnything
} from '../../workflow/new-feature-form'
import StartSessionToggle from './StartSessionToggle.vue'
import TemplateSplitButton from './TemplateSplitButton.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const writes = useWorkflowWritesStore()
const workflow = useWorkflowBoardStore()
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
const epic = ref<EpicChoice>(
  noEpicChoice(
    usableEpic(
      (workflowDialogs.current?.kind === 'new-feature' ? workflowDialogs.current.epic : undefined) ??
        (board.view === 'features' ? navigation.backEpic?.id : undefined)
    )
  )
)
const epicInvalid = ref(false)
/** Das Epic, das dieser Dialog angelegt hat, solange das Feature noch nicht geschrieben ist: Wer abbricht, nimmt es wieder heraus. */
const madeEpic = ref<string>()
/** Nach einem Teilzustand: Fehlendes ergänzen, ohne Vorhandenes zu ändern. */
const offerComplete = ref(false)
/** Vorgabe aus der Konfiguration; gilt nur für dieses Feature. */
const startSession = ref(!!board.config?.featureSession)
const { startNow, template, withTemplate, picker, alt, choiceOf } = useCreateStart('new-feature', startSession)

/* Getippte Eingaben gehen nicht ohne Rückfrage verloren: Esc, × und Abbrechen fragen erst. */
const confirming = ref(false)
const fields = computed(() => ({
  title: title.value,
  slug: slug.value,
  slugEdited: slugEdited.value,
  description: description.value
}))
const typed = computed(() => typedAnything(fields.value) || (isNewEpic(epic.value) && !!epic.value.title.trim()))

/** Schließen ohne geschriebenes Feature: ein dafür angelegtes, noch leeres Epic geht wieder. */
function leave(): void {
  if (madeEpic.value) void board.epicWork.discardEmptyEpic(madeEpic.value)
  emit('close')
}

function requestClose(): void {
  if ((!typed.value && !madeEpic.value) || busy.value) return leave()
  confirming.value = !confirming.value
}

const root = computed(() => board.config?.root ?? board.snapshot?.root ?? '')
const shownSlug = computed(() => slugOf(fields.value))
const resultPath = computed(() => pathOf(root.value, shownSlug.value))
const slugProblem = computed(() => {
  const found = slugProblemOf(shownSlug.value)
  return found && (found === 'invalid' ? t.value.workflow.newFeature.invalidName : t.value.workflow.newFeature.reserved)
})

const canCreate = computed(() => canCreateFeature(fields.value, busy.value))
const slugHint = computed(() => slugProblem.value ?? t.value.workflow.newFeature.slugHint)
const sessionHint = computed(() =>
  startNow.value ? t.value.workflow.newFeature.startSessionHint : t.value.workflow.newFeature.hint
)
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
    case 'exists':
      return text.exists
    case 'reserved':
      return text.reserved
    case 'invalidRoot':
      return text.invalidRoot
    case 'invalidName':
      return text.invalidName
    case 'partial':
      return `${t.value.workflow.ticket.writeFailed(failure.message)} ${text.partial(failure.created)}`
  }
}

/**
 * `choice` kommt aus der Auswahl der Vorlage; ohne sie startet (mit Haken)
 * die Standard-Vorlage. Ein unveränderter Text wird erst mit den wirklichen
 * Pfaden gefüllt, ein geänderter gilt wörtlich.
 */
async function create(complete = false, picked?: TemplateChoice): Promise<void> {
  const choice = choiceOf(picked)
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
      const added = await board.epicWork.addEpic(epic.value.title, epic.value.description)
      if (!added.ok) {
        problem.value = added.message
        return
      }
      // Scheitert das Anlegen des Features danach, bleibt das Epic gewählt: Ein zweiter Versuch legt kein zweites an.
      epicId = added.id
      madeEpic.value = added.id
      epic.value = noEpicChoice(added.id)
    }
    const result = await writes.writeFeature(createFeatureRequest(fields.value, complete, startNow.value, epicId))
    if (result.kind === 'created') {
      // Hat man nach dem Fehler ein anderes Epic gewählt, bleibt das angelegte leer: raus damit.
      if (madeEpic.value && madeEpic.value !== epicId) void board.epicWork.discardEmptyEpic(madeEpic.value)
      madeEpic.value = undefined
      emit('close')
      navigation.openCreatedFeature(shownSlug.value)
      void workflow.startFeatureSession({
        title: title.value.trim(),
        path: result.path,
        description: description.value.trim(),
        ticket: result.ticket,
        startSession: startNow.value,
        choice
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
      <input
        v-model="title"
        type="text"
        maxlength="80"
        required
        autofocus
        @input="
          offerComplete = false;
          confirming = false
        "
      />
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
      <span class="caption"
        >{{ t.workflow.newFeature.description }} <small>{{ t.workflow.newTicket.optional }}</small></span
      >
      <textarea v-model="description" rows="3" maxlength="2000" @input="confirming = false"></textarea>
    </label>
    <EpicField v-if="board.config" v-model="epic" :invalid="epicInvalid && !epicChoiceReady(epic)" />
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
        <button type="button" class="button quiet" :disabled="busy" @click="requestClose">
          {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
        </button>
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
