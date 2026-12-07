<script setup lang="ts">
/**
 * „Neues Feature“: Name, Ordnername und Beschreibung; legt spec.md und issues/
 * an. Mit dem Haken „Gleich eine Session starten“ (Vorgabe aus der
 * Konfiguration) kommt das Ticket „Erstes Konzept“ dazu, und gleich startet
 * eine Session daran, mit der Standard-Vorlage für „Neues Feature“; der
 * Pfeil am Knopf „Anlegen + <Vorlage>“ wählt eine andere (session-templates/05).
 */
import { computed, ref } from 'vue'
import { folderSlug } from '../../../../shared/workflow/markdown'
import type { CreateResult } from '../../../../shared/workflow/model'
import { firstTickets, type PromptSubject } from '../../../../shared/workflow/prompt'
import { FEATURE_SLUG, isReservedName } from '../../../../shared/workflow/paths'
import { api } from '../../app/api'
import { currentLanguage, useMessages } from '../../i18n'
import { errorText } from '../../readable-error'
import { useWorkflowStore, type TemplateChoice } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import ConfigDiscardConfirm from './ConfigDiscardConfirm.vue'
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
/** Nach einem Teilzustand: Fehlendes ergänzen, ohne Vorhandenes zu ändern. */
const offerComplete = ref(false)
/** Vorgabe aus der Konfiguration; gilt nur für dieses Feature. */
const startSession = ref(!!workflow.config?.featureSession)

/* Getippte Eingaben gehen nicht ohne Rückfrage verloren: Esc, × und Abbrechen fragen erst. */
const confirming = ref(false)
const typed = computed(() => !!title.value.trim() || !!description.value.trim() || slugEdited.value)

function requestClose(): void {
  if (!typed.value || busy.value) return emit('close')
  confirming.value = !confirming.value
}

const root = computed(() => workflow.config?.root ?? workflow.snapshot?.root ?? '')
const shownSlug = computed(() => (slugEdited.value ? slug.value : folderSlug(title.value)))
const resultPath = computed(() => `${root.value}/${shownSlug.value || '…'}/spec.md · issues/`)
const slugProblem = computed(() => {
  if (!shownSlug.value) return undefined
  if (!FEATURE_SLUG.test(shownSlug.value)) return t.value.workflow.newFeature.invalidName
  if (isReservedName(shownSlug.value)) return t.value.workflow.newFeature.reserved
  return undefined
})

const template = computed(() => workflow.defaultTemplate('new-feature'))
const canCreate = computed(() => !busy.value && !!title.value.trim() && !!shownSlug.value && !slugProblem.value)
/** Für die Vorschau: das Feature, wie es entstehen wird, mit dem Ticket „Erstes Konzept“. */
const subject = (): PromptSubject => {
  const path = `${root.value}/${shownSlug.value}`
  return {
    kind: 'feature',
    feature: { title: title.value.trim(), path, description: description.value.trim(), ticket: `${path}/issues/01-${folderSlug(firstTickets[currentLanguage()].title)}.md` }
  }
}

function editSlug(event: Event): void {
  slug.value = (event.target as HTMLInputElement).value
  slugEdited.value = !!slug.value
  offerComplete.value = false
}

function describe(result: Exclude<CreateResult, { kind: 'created' }>): string {
  const text = t.value.workflow.newFeature
  if (result.kind === 'exists') return text.exists
  if (result.kind === 'invalid') return result.reason === 'reserved' ? text.reserved : result.reason === 'root' ? text.invalidRoot : text.invalidName
  return `${t.value.workflow.ticket.writeFailed(result.message)} ${text.partial(result.created)}`
}

/**
 * `choice` kommt aus der Auswahl der Vorlage; ohne sie startet (mit Haken)
 * die Standard-Vorlage. Ein unveränderter Text wird erst mit den wirklichen
 * Pfaden gefüllt, ein geänderter gilt wörtlich.
 */
/** Alt+Klick auf „Anlegen + …“ (session-templates/11): wie in „Neues Ticket“, siehe dort. */
let altSubmit = false
async function create(complete = false, picked?: TemplateChoice): Promise<void> {
  const choice = picked ?? (altSubmit ? workflow.optionsChoice('new-feature') : undefined)
  altSubmit = false
  if (busy.value || !title.value.trim() || !shownSlug.value || slugProblem.value) return
  busy.value = true
  problem.value = undefined
  try {
    const result = await api.workflow.createFeature({
      slug: shownSlug.value, title: title.value.trim(), description: description.value.trim(), complete, startSession: startSession.value
    })
    if (result.kind === 'created') {
      emit('close')
      workflow.openCreatedFeature(shownSlug.value)
      void workflow.startFeatureSession({
        title: title.value.trim(), path: result.path, description: description.value.trim(), ticket: result.ticket, startSession: startSession.value, choice
      })
      return
    }
    problem.value = describe(result)
    offerComplete.value = result.kind === 'failed' && result.created.length > 0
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
      <small id="feature-slug-hint">{{ slugProblem ?? t.workflow.newFeature.slugHint }}</small>
    </label>
    <div class="field">
      <span class="caption">{{ t.workflow.newFeature.result }}</span>
      <p id="feature-result" class="path">{{ resultPath }}</p>
    </div>
    <label class="field">
      <span class="caption">{{ t.workflow.newFeature.description }} <small>{{ t.workflow.newTicket.optional }}</small></span>
      <textarea v-model="description" rows="3" maxlength="2000" @input="confirming = false"></textarea>
    </label>
    <div class="session-choice">
      <label class="toggle">
        <input v-model="startSession" type="checkbox" aria-describedby="feature-session-hint" />
        {{ t.workflow.newFeature.startSession }}
      </label>
      <small id="feature-session-hint" class="toggle-hint">{{ startSession ? t.workflow.newFeature.startSessionHint : t.workflow.newFeature.hint }}</small>
    </div>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions="{ keys }">
      <ConfigDiscardConfirm v-if="confirming" @keep="confirming = false" @discard="emit('close')" />
      <template v-else>
        <!-- Eine Nebenaktion steht links abseits (DESIGN.md, Dialoge). -->
        <button v-if="offerComplete" type="button" class="button side-action" :disabled="busy" @click="create(true)">
          {{ t.workflow.newFeature.complete }}
        </button>
        <button type="button" class="button quiet" :disabled="busy" @click="requestClose">{{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
        <TemplateSplitButton
          v-if="startSession && template"
          entry="new-feature"
          :subject="subject"
          arrow-class="button primary"
          :disabled="!canCreate"
          :context="t.workflow.templates.picker.forNewFeature(title.trim())"
          :start-label="t.workflow.templates.picker.createAndStart"
          :options-label="t.workflow.templates.picker.createWithOptions"
          @start="(choice) => create(false, choice)"
        >
          <button
            type="submit"
            class="button primary main"
            :disabled="!canCreate"
            :title="`${t.workflow.templates.picker.startWith(template.name)}. ${t.workflow.templates.picker.altHint}`"
            @click="(event: MouseEvent) => (altSubmit = event.altKey)"
          >
            <AppIcon name="play" /> {{ t.workflow.templates.picker.createWith(template.name) }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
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
.session-choice {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.toggle input {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin: 0;
}

small.toggle-hint {
  padding-inline-start: 24px;
  line-height: 1.5;
}

.side-action {
  margin-inline-end: auto;
}
</style>
