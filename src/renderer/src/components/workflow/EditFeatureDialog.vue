<script setup lang="ts">
/**
 * „Feature bearbeiten“: Name und Beschreibung in spec.md. Der Ordner bleibt,
 * damit Tickets, Sessions und Verweise gültig bleiben
 * (.scratch/workflow-board/issues/18-feature-bearbeiten.md). Hier wird ein
 * Feature auch eingestellt und wiederbelebt.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { errorText } from '../../errors/readable-error'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import AppIcon from '../ui/AppIcon.vue'
import { epicChanged, epicChoiceReady, isNewEpic, noEpicChoice, type EpicChoice } from '../../workflow/epic-field'
import EpicField from './EpicField.vue'
import { canSaveEdit, canSunset, editDirty, editEffect, restoresTickets } from '../../workflow/feature-dialogs'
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
/** Das Epic, das dieser Dialog angelegt hat, solange das Speichern fehlte: Wer abbricht, nimmt es wieder heraus. */
const madeEpic = ref<string>()

/** Schließen ohne gespeichertes Feature: ein dafür angelegtes, noch leeres Epic geht wieder. */
function leave(): void {
  if (madeEpic.value) void board.epicWork.discardEmptyEpic(madeEpic.value)
  emit('close')
}
const epicDirty = computed(() => epicChanged(epic.value, board.feature?.epic ?? ''))
const dirty = computed(() => editDirty(board.feature, title.value, description.value, epicDirty.value))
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
    let epicId = epic.value.value
    if (isNewEpic(epic.value)) {
      const added = await board.epicWork.addEpic(epic.value.title, epic.value.description)
      if (!added.ok) {
        problem.value = added.message
        return
      }
      // Scheitert das Speichern danach, bleibt das Epic gewählt: Ein zweiter Versuch legt kein zweites an.
      epicId = added.id
      madeEpic.value = added.id
      epic.value = noEpicChoice(added.id)
    }
    // Der Stand von jetzt: Nach einer Meldung „geändert“ gilt der neu gelesene.
    const result = await writes.saveFeature({
      feature: feature.id,
      hash: feature.specHash,
      title: title.value.trim(),
      description: description.value,
      ...(epicDirty.value ? { epic: epicId } : {})
    })
    const effect = editEffect(result)
    if (effect.kind === 'saved') {
      if (madeEpic.value && madeEpic.value !== epicId) void board.epicWork.discardEmptyEpic(madeEpic.value)
      madeEpic.value = undefined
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
      <button type="button" class="button quiet" :disabled="busy" @click="leave">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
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
