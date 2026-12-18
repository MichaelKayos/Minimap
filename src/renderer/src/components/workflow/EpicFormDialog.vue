<script setup lang="ts">
/**
 * „Neues Epic“, „Epic bearbeiten“ und „Epic eintragen“ (ein nur über `epic:`
 * bekanntes Epic bekommt Titel und Beschreibung; workflow-board/50). Titel und
 * Beschreibung stehen in `epics` der Workflow-Konfiguration; die ID entsteht
 * beim Anlegen aus dem Titel und bleibt danach fest. Bearbeiten fasst keine
 * `spec.md` an. Beim Bearbeiten steht links „Epic löschen …“.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { canSaveEpic, epicFormDirty, epicFormTexts, epicShownId, oneLine } from '../../workflow/epic-field'
import AppIcon from '../ui/AppIcon.vue'
import DialogCancelButton from './DialogCancelButton.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ mode: 'new' | 'register' | 'edit'; epicId?: string | undefined }>()
const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const boardNotices = useWorkflowNoticesStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const t = useMessages()

const entry = computed(() => board.config?.epics.find(({ id }) => id === props.epicId))
const title = ref(entry.value?.title ?? '')
const description = ref(entry.value?.description ?? '')
const busy = ref(false)
const problem = ref<string>()

const words = computed(() => t.value.workflow.epic)
const shownId = computed(() => epicShownId(props.mode, title.value, props.epicId, board.epicWork.idFor))
const dirty = computed(() => epicFormDirty(entry.value, title.value, description.value))
const canSave = computed(() => canSaveEpic(props.mode, title.value, dirty.value, busy.value))
const texts = computed(() =>
  epicFormTexts(props.mode, props.epicId, { busy: busy.value, dirty: dirty.value }, words.value)
)

async function save(): Promise<void> {
  if (!canSave.value) return
  busy.value = true
  problem.value = undefined
  try {
    const result =
      props.mode === 'edit'
        ? await board.epicWork.changeEpic(props.epicId ?? '', title.value, description.value)
        : await board.epicWork.addEpic(
            title.value,
            description.value,
            props.mode === 'register' ? props.epicId : undefined
          )
    if (!result.ok) {
      problem.value = result.message
      return
    }
    const done = texts.value.done(oneLine(title.value))
    emit('close')
    if (props.mode === 'new') navigation.showEpic(result.id)
    boardNotices.notifyPage(done)
  } finally {
    busy.value = false
  }
}

function remove(): void {
  if (busy.value || !props.epicId) return
  // Wechselt zu „Löschen“: erst dieser Dialog zu, dann der neue auf (`dialogs.show`).
  workflowDialogs.close()
  workflowDialogs.openEpic({ kind: 'delete', id: props.epicId })
}
</script>

<template>
  <WorkflowDialog :title="texts.heading" :busy="busy" @close="emit('close')" @submit="save">
    <label class="field">
      <span class="caption">{{ words.newEpic.name }}</span>
      <input
        v-model="title"
        type="text"
        maxlength="80"
        required
        autofocus
        autocomplete="off"
        :placeholder="mode === 'new' ? words.newEpic.namePlaceholder : undefined"
      />
    </label>
    <label class="field">
      <span class="caption">{{ words.newEpic.description }} <small>{{ t.workflow.newTicket.optional }}</small></span>
      <textarea
        v-model="description"
        rows="2"
        maxlength="1000"
        :placeholder="mode === 'new' ? words.newEpic.descriptionPlaceholder : undefined"
      ></textarea>
    </label>
    <div class="field">
      <span class="caption">{{ words.newEpic.id }}</span>
      <p class="path">{{ shownId }}</p>
      <small>{{ texts.idHint }}</small>
    </div>
    <small v-if="mode !== 'edit'">{{ words.newEpic.storedIn }}</small>
    <p v-if="problem" class="error" role="alert">{{ problem }}</p>
    <template #actions="{ keys }">
      <button
        v-if="mode === 'edit'"
        type="button"
        class="button quiet danger-text side-action"
        :disabled="busy"
        @click="remove"
      >
        {{ words.edit.delete }}
      </button>
      <DialogCancelButton :shortcut="keys.cancel" :disabled="busy" @click="emit('close')" />
      <button type="submit" class="button primary" :disabled="!canSave" :title="texts.submitTitle">
        <AppIcon name="check" /> {{ texts.submit }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.side-action {
  margin-inline-end: auto;
}

.button.quiet.danger-text {
  color: var(--red);
}

.button.quiet.danger-text:hover:not(:disabled) {
  color: var(--red);
  background: var(--red-bg);
}
</style>
