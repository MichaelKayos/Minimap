<script setup lang="ts">
/**
 * Der Dialog des Gruppenbaums (whiteboards/04; Clickdummy `addgroup`, `subgroup`, `editgroup`,
 * `removegroup` und „Name und Gruppe“): eine Gruppe anlegen (Name und übergeordnete Gruppe),
 * bearbeiten (Umbenennen, Verschieben, Auflösen nach Rückfrage) oder ein Board einer Gruppe
 * zuordnen. Ziele zeigt er mit vollständigem Pfad; beim Bearbeiten fehlen die Gruppe selbst und
 * ihre Nachfahren. Was der Hauptprozess abweist, steht unter den Feldern.
 */
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { GroupDialogRequest } from '../../composables/use-whiteboard-groups'
import { useDialogsStore } from '../../stores/dialogs'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{
  request: GroupDialogRequest
  choices: readonly { id: string; path: string }[]
  busy: boolean
  error: string
}>()
const emit = defineEmits<{ close: []; save: [name: string, target: string | undefined]; dissolve: [] }>()

const t = useMessages()
const g = computed(() => t.value.whiteboards.grouping)
const dialogs = useDialogsStore()
const field = useTemplateRef('field')
const select = useTemplateRef('select')

const assigning = computed(() => props.request.kind === 'assign')
const title = computed(() => {
  const request = props.request
  if (request.kind === 'assign') return g.value.assign
  if (request.kind === 'edit') return g.value.edit
  return request.parent === undefined ? g.value.newGroup : g.value.newSubgroup
})
const name = ref(props.request.kind === 'edit' ? props.request.name : '')
/** Das gewählte Ziel; `''` heißt oberste Ebene bzw. „Ohne Gruppe“. */
const target = ref((props.request.kind === 'assign' ? props.request.group : props.request.parent) ?? '')

onMounted(() => (assigning.value ? select.value?.focus() : field.value?.select()))
watch(
  () => props.error,
  (error) => {
    if (error) (assigning.value ? select.value : field.value)?.focus()
  }
)

function save(): void {
  if (!props.busy) emit('save', name.value, target.value || undefined)
}

async function askDissolve(): Promise<void> {
  const request = props.request
  if (request.kind !== 'edit' || props.busy) return
  const body = [g.value.dissolveBoards, ...(request.children ? [g.value.dissolveChildren] : [])].join(' ')
  const confirmed = await dialogs.confirm({
    title: g.value.dissolveTitle(request.name),
    body,
    action: g.value.dissolveConfirm,
    destructive: true
  })
  if (confirmed) emit('dissolve')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog whiteboard-group"
    aria-labelledby="whiteboard-group-title"
    :busy="busy"
    @close="emit('close')"
  >
    <form class="whiteboard-group-form" @submit.prevent="save">
      <header class="dialog-heading">
        <h1 id="whiteboard-group-title">{{ title }}</h1>
        <button type="button" class="button quiet close" :aria-label="g.cancel" :disabled="busy" @click="emit('close')">
          <AppIcon name="close" />
        </button>
      </header>
      <div class="whiteboard-group-body">
        <p v-if="request.kind === 'assign'" class="whiteboard-group-board">{{ request.board.name }}</p>
        <label v-else class="whiteboard-group-field">
          {{ g.name }}
          <input
            ref="field"
            v-model="name"
            type="text"
            maxlength="200"
            autocomplete="off"
            :readonly="busy"
            :aria-describedby="error ? 'whiteboard-group-error' : undefined"
          />
        </label>
        <label class="whiteboard-group-field">
          {{ assigning ? g.group : g.parent }}
          <select ref="select" v-model="target" :disabled="busy">
            <option value="">{{ assigning ? t.whiteboards.ungrouped : g.topLevel }}</option>
            <option v-for="choice in choices" :key="choice.id" :value="choice.id">{{ choice.path }}</option>
          </select>
        </label>
        <p v-if="error" id="whiteboard-group-error" class="whiteboard-group-error" role="alert">{{ error }}</p>
      </div>
      <div class="actions">
        <button
          v-if="request.kind === 'edit'"
          type="button"
          class="button danger dissolve"
          :disabled="busy"
          @click="askDissolve"
        >
          {{ g.dissolve }}
        </button>
        <button type="button" class="button" :disabled="busy" @click="emit('close')">{{ g.cancel }}</button>
        <button type="submit" class="button primary" :disabled="busy">
          {{ request.kind === 'create' ? g.create : g.save }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.whiteboard-group {
  width: min(440px, calc(100vw - 24px));
}

.whiteboard-group-body {
  display: grid;
  gap: 12px;
  padding: 14px 16px;
}

.whiteboard-group-field {
  display: grid;
  gap: 4px;
  font-size: var(--text-s);
}

.whiteboard-group-board {
  margin: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.whiteboard-group-error {
  margin: 0;
  color: var(--red);
}

/* Auflösen steht abgesetzt links, Abbrechen und Speichern rechts. */
.dissolve {
  margin-right: auto;
}
</style>
