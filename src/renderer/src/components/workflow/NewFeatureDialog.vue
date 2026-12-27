<script setup lang="ts">
/**
 * „Neues Feature“: Name, Ordnername und Beschreibung; legt spec.md und issues/
 * an. Mit dem Haken „Gleich eine Session starten“ (Vorgabe aus der
 * Konfiguration) kommt das Ticket „Erstes Konzept“ dazu, und gleich startet
 * eine Session daran, mit der Standard-Vorlage für „Neues Feature“; der
 * Pfeil am Knopf „Anlegen + <Vorlage>“ wählt eine andere (session-templates/05).
 */
import { computed, ref } from 'vue'
import { firstTickets, type PromptSubject } from '../../../../shared/workflow/prompt'
import { useCreateStart } from '../../composables/use-create-start'
import { useFeatureCreate } from '../../composables/use-feature-create'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { useMadeEpic } from '../../composables/use-made-epic'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { useWorkflowBoardStore } from '../../stores/workflow-board'
import AppIcon from '../ui/AppIcon.vue'
import ConfigDiscardConfirm from '../ui/ConfigDiscardConfirm.vue'
import { epicChoiceReady, isNewEpic, noEpicChoice, usableEpic, type EpicChoice } from '../../workflow/epic-field'
import EpicField from './EpicField.vue'
import {
  featureSubject,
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
/** Rot erst nach einem Versuch, und nur, solange die Wahl nicht reicht. */
const epicShownInvalid = computed(() => epicInvalid.value && !epicChoiceReady(epic.value))
const madeEpic = useMadeEpic()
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
/** Nach einem Teilzustand (`offerComplete`): Fehlendes ergänzen, ohne Vorhandenes zu ändern. */
const { busy, problem, offerComplete, epicInvalid, canCreate, create } = useFeatureCreate(
  {
    fields: () => fields.value,
    epicReady: () => epicChoiceReady(epic.value),
    startNow: () => startNow.value,
    slug: () => shownSlug.value,
    choiceOf
  },
  {
    chosenEpic: () => madeEpic.chosenId(epic),
    settleEpic: (id) => madeEpic.settle(id),
    write: (request) => writes.writeFeature(request),
    close: () => emit('close'),
    openCreated: (slug) => navigation.openCreatedFeature(slug),
    startSession: (feature) => workflow.startFeatureSession(feature)
  }
)
const typed = computed(() => typedAnything(fields.value) || (isNewEpic(epic.value) && !!epic.value.title.trim()))

/** Schließen ohne geschriebenes Feature: ein dafür angelegtes, noch leeres Epic geht wieder. */
function leave(): void {
  madeEpic.discard()
  emit('close')
}

function requestClose(): void {
  if ((!typed.value && !madeEpic.made.value) || busy.value) return leave()
  confirming.value = !confirming.value
}

const root = computed(() => board.config?.root ?? board.snapshot?.root ?? '')
const shownSlug = computed(() => slugOf(fields.value))
const resultPath = computed(() => pathOf(root.value, shownSlug.value))
const slugProblem = computed(() => {
  const found = slugProblemOf(shownSlug.value)
  return found && (found === 'invalid' ? t.value.workflow.newFeature.invalidName : t.value.workflow.newFeature.reserved)
})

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
    <EpicField v-if="board.config" v-model="epic" :invalid="epicShownInvalid" />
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
