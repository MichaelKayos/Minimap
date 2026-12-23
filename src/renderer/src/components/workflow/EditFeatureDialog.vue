<script setup lang="ts">
/**
 * „Feature bearbeiten“: Name und Beschreibung in spec.md. Der Ordner bleibt,
 * damit Tickets, Sessions und Verweise gültig bleiben
 * (.scratch/workflow-board/issues/18-feature-bearbeiten.md). Hier wird ein
 * Feature auch eingestellt und wiederbelebt. Der Schalter „Autopilot“ setzt die
 * Markierung in spec.md mit „Speichern“, wie die übrigen Felder (workflow-board/62).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useMadeEpic } from '../../composables/use-made-epic'
import { errorText } from '../../errors/readable-error'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import AppIcon from '../ui/AppIcon.vue'
import { epicChanged, epicChoiceReady, noEpicChoice, type EpicChoice } from '../../workflow/epic-field'
import EpicField from './EpicField.vue'
import {
  canSaveEdit,
  canSunset,
  editDirty,
  editEffect,
  featureEditRequest,
  restoresTickets
} from '../../workflow/feature-dialogs'
import DialogCancelButton from './DialogCancelButton.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const workflowDialogs = useWorkflowDialogsStore()
const writes = useWorkflowWritesStore()
const t = useMessages()

const title = ref(board.feature?.title ?? '')
const description = ref(board.feature?.description ?? '')
/** Was gerade geschrieben wird; der Knopf sagt es, Esc wartet. */
const working = ref<'save' | 'revive'>()
const busy = computed(() => working.value !== undefined)
const problem = ref<string>()
const reviveProblem = ref<string>()
/** Ungespeichert: Einstellen schlösse den Dialog und verwürfe die Eingaben. */
/** Das Epic (workflow-board/50): `epic:` in der `spec.md`; „Neues Epic …“ entsteht erst beim Speichern. */
const epic = ref<EpicChoice>(noEpicChoice(board.feature?.epic ?? ''))
const epicInvalid = ref(false)
const madeEpic = useMadeEpic()

/** Schließen ohne gespeichertes Feature: ein dafür angelegtes, noch leeres Epic geht wieder. */
function leave(): void {
  madeEpic.discard()
  emit('close')
}
const epicDirty = computed(() => epicChanged(epic.value, board.feature?.epic ?? ''))
/**
 * Für den Autopilot markiert (always-on-agents/20); nur für ein aktives Feature.
 * Beginnt mit dem Wert, den der Schalter zeigt (auch einem, der gerade geschrieben
 * wird), und zählt als Änderung nur, wenn der Haken davon abweicht: Ein Stand,
 * der nach dem Öffnen kommt, schreibt so keinen alten Wert zurück.
 */
const autopilotAtOpen = board.feature ? board.autopilotWork.isOn(board.feature) : false
const autopilot = ref(autopilotAtOpen)
const autopilotDirty = computed(() => !!board.feature && autopilot.value !== autopilotAtOpen)
const dirty = computed(() =>
  editDirty(board.feature, title.value, description.value, epicDirty.value || autopilotDirty.value)
)
/** Tickets, die beim Einstellen wontfix wurden und es noch sind. */
const restorable = computed(() => (board.featureId ? board.restorableOf(board.featureId).length : 0))
const restoreTickets = ref(true)

// Für die Knöpfe: Einstellen nur für ein aktives Feature und ohne ungespeicherte Eingaben (`canSunset`).
const sunsetOffered = computed(() => !!board.feature && !board.feature.sunset)
const sunsetBlocked = computed(() => !canSunset(dirty.value, busy.value))
const sunsetTitle = computed(() => (dirty.value ? t.value.workflow.editFeature.saveFirst : undefined))
const saveBlocked = computed(() => !canSaveEdit(title.value, dirty.value, busy.value))
const saveTitle = computed(() => (dirty.value ? undefined : t.value.workflow.editFeature.unchanged))
const saveLabel = computed(() =>
  working.value === 'save' ? t.value.workflow.editFeature.busy : t.value.workflow.editFeature.save
)
const reviveLabel = computed(() =>
  working.value === 'revive' ? t.value.workflow.restore.busy : t.value.workflow.restore.confirm
)

/* Einstellen und Wiederbeleben gehören zum Feature, nicht ins Board. */
function sunset(): void {
  if (!canSunset(dirty.value, false)) return
  emit('close')
  workflowDialogs.show({ kind: 'sunset' })
}

async function revive(): Promise<void> {
  const id = board.featureId
  if (busy.value || !id) return
  working.value = 'revive'
  reviveProblem.value = undefined
  try {
    const result = await writes.revive(id, {
      restoreTickets: restoresTickets(restorable.value, restoreTickets.value)
    })
    if (result.ok) emit('close')
    else reviveProblem.value = result.message
  } finally {
    working.value = undefined
  }
}

async function save(): Promise<void> {
  const feature = board.feature
  if (!feature || !canSaveEdit(title.value, dirty.value, busy.value)) return
  if (!epicChoiceReady(epic.value)) {
    epicInvalid.value = true
    return
  }
  working.value = 'save'
  problem.value = undefined
  const text = t.value.workflow.editFeature
  try {
    const chosen = await madeEpic.chosenId(epic)
    if (!chosen.ok) {
      problem.value = chosen.message
      return
    }
    const epicId = chosen.id
    // Der Stand von jetzt: Nach einer Meldung „geändert“ gilt der neu gelesene.
    const result = await writes.saveFeature(
      featureEditRequest(
        feature,
        title.value,
        description.value,
        { changed: epicDirty.value, id: epicId },
        autopilotDirty.value ? autopilot.value : undefined
      )
    )
    const effect = editEffect(result)
    if (effect.kind === 'saved') {
      madeEpic.settle(epicId)
      boardNotices.notifyBoard(text.saved)
      emit('close')
      return
    }
    problem.value =
      effect.kind === 'writeFailed' ? t.value.workflow.ticket.writeFailed(effect.message) : text[effect.kind]
  } catch (error) {
    problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
  } finally {
    working.value = undefined
  }
}
</script>

<template>
  <WorkflowDialog :title="t.workflow.editFeature.title" :busy="busy" @close="leave" @submit="save">
    <label class="field">
      <span class="caption">{{ t.workflow.editFeature.name }}</span>
      <input v-model="title" type="text" maxlength="80" required autofocus />
    </label>
    <label class="field">
      <span class="caption"
        >{{ t.workflow.editFeature.description }} <small>{{ t.workflow.newTicket.optional }}</small></span
      >
      <textarea v-model="description" rows="4" maxlength="2000"></textarea>
    </label>
    <EpicField v-if="board.config" v-model="epic" :invalid="epicInvalid && !epicChoiceReady(epic)" />
    <label v-if="board.feature && !board.feature.sunset" class="toggle" data-field="autopilot">
      <input v-model="autopilot" type="checkbox" />
      {{ t.autopilot.name }}
    </label>
    <div class="field">
      <span class="caption">{{ t.workflow.editFeature.folder }}</span>
      <p class="path">{{ board.feature?.path }}/</p>
      <small>{{ t.workflow.editFeature.hint }}</small>
    </div>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>

    <!-- Ein eingestelltes Feature: Zustand, Grund und der Weg zurück, mit den Tickets. -->
    <section v-if="board.feature?.sunset" class="revive" aria-labelledby="edit-feature-sunset">
      <p id="edit-feature-sunset" class="state">
        {{ t.workflow.editFeature.sunsetState(board.feature.sunsetReason) }}
      </p>
      <label v-if="restorable > 0" class="toggle">
        <input v-model="restoreTickets" type="checkbox" aria-describedby="edit-feature-restore-hint" />
        {{ t.workflow.restore.option(restorable) }}
      </label>
      <small v-if="restorable > 0" id="edit-feature-restore-hint">{{ t.workflow.restore.hint }}</small>
      <small v-else>{{ t.workflow.restore.none }}</small>
      <div class="revive-action">
        <button type="button" class="button" :disabled="busy" @click="revive">
          <AppIcon name="history" /> {{ reviveLabel }}
        </button>
      </div>
      <div v-if="reviveProblem" class="error-row">
        <p class="error" role="alert">{{ reviveProblem }}</p>
        <button type="button" class="button quiet" :disabled="busy" @click="revive">
          {{ t.workflow.sunset.retry }}
        </button>
      </div>
    </section>

    <template #actions="{ keys }">
      <button
        v-if="sunsetOffered"
        type="button"
        class="button side-action"
        :disabled="sunsetBlocked"
        :title="sunsetTitle"
        @click="sunset"
      >
        <AppIcon name="archive" /> {{ t.workflow.board.sunsetFeature }}
      </button>
      <DialogCancelButton :shortcut="keys.cancel" :disabled="busy" @click="leave" />
      <button type="submit" class="button primary" :disabled="saveBlocked" :title="saveTitle">
        <AppIcon name="check" /> {{ saveLabel }} <kbd v-if="working !== 'save'">{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
/* Abgesetzt links: betrifft das ganze Feature, nicht nur Name und Beschreibung. */
.side-action {
  margin-inline-end: auto;
}

/* Abgesetzt durch eine Linie, wie ein eigener Abschnitt im Dialog. */
.revive {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.state {
  margin: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.revive-action {
  display: flex;
}
</style>
