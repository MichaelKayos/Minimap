<script setup lang="ts">
import { onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import {
  efforts,
  models,
  permissionModes,
  type ClaudeDefaults,
  type Effort,
  type FolderList,
  type Model,
  type NewSessionForm,
  type NewSessionRequest,
  type PermissionMode
} from '../../../shared/new-session'
import AppIcon from './AppIcon.vue'
import FolderSearch from './FolderSearch.vue'

/** Der Dialog „Neue Session“, als Fenster über dem Raster. */
const emit = defineEmits<{ cancel: []; start: [request: NewSessionRequest] }>()

const dialog = useTemplateRef('dialog')
const folderSearch = useTemplateRef('folderSearch')

/** `''` steht in jeder Auswahl für „Standard“. */
const input = reactive({
  folder: '',
  model: '' as Model | '',
  effort: '' as Effort | '',
  permissionMode: '' as PermissionMode | '',
  // Jedes Mal leer.
  name: '',
  prompt: ''
})
const environmentName = ref('')
const folders = ref<FolderList>()
const defaults = ref<ClaudeDefaults>({})
/** Erst mit den gemerkten Werten darf der Dialog starten. */
const ready = ref(false)
const failure = ref('')
const shortcut = ref<Pick<NewSessionForm, 'shortcutModifier' | 'startShortcut'>>()

function standard(value: string | undefined): string {
  return value ? `Standard (${value})` : 'Standard'
}

// Die Einstellungen eines Projekts hängen am Startordner, der Effort auch am
// Model. Erst wenn die gemerkte Wahl da ist, steht beides fest.
watch(
  [ready, () => input.folder, () => input.model],
  async ([isReady, folder, model], _previous, onCleanup) => {
    if (!isReady) return
    let outdated = false
    onCleanup(() => (outdated = true))
    defaults.value = {}
    const found = await window.minimap
      .newSession.claudeDefaults({ folder, model: model || undefined })
      .catch((error: unknown) => {
        console.error('Claude-Einstellungen lesen:', error)
        return {}
      })
    if (!outdated) defaults.value = found
  }
)

async function load(): Promise<void> {
  const [form, environment] = await Promise.all([
    window.minimap.newSession.form(),
    window.minimap.windowEnvironment()
  ])
  environmentName.value = environment?.name ?? ''
  shortcut.value = form
  input.folder = form.choices.folder
  input.model = form.choices.model ?? ''
  input.effort = form.choices.effort ?? ''
  input.permissionMode = form.choices.permissionMode ?? ''
  ready.value = true
}

onMounted(() => {
  dialog.value!.showModal()
  load().catch((error: unknown) => (failure.value = String(error)))
  window.minimap
    .newSession.folders()
    .then((list) => (folders.value = list))
    .catch((error: unknown) => (failure.value = String(error)))
})

function submit(): void {
  if (!ready.value || !folderSearch.value?.settle()) return
  emit('start', {
    folder: input.folder,
    model: input.model || undefined,
    effort: input.effort || undefined,
    permissionMode: input.permissionMode || undefined,
    name: input.name,
    prompt: input.prompt
  })
}

function keydown(event: KeyboardEvent): void {
  const modifier = shortcut.value?.shortcutModifier
  if (event.key !== 'Enter' || !modifier || !event[modifier]) return
  event.preventDefault()
  if (!event.repeat && !event.isComposing) submit()
}
</script>

<template>
  <!--
    Ein modales <dialog>: Das Raster dahinter ist so lange nicht bedienbar.
    Esc löst „cancel“ aus. Schließt der Browser ohne dieses Ereignis, zählt
    „close“. Ein Klick daneben schließt nicht, sonst ginge der Text verloren.
  -->
  <dialog
    ref="dialog"
    class="new-session-dialog"
    aria-labelledby="new-session-title"
    @cancel.prevent="$emit('cancel')"
    @close="$emit('cancel')"
    @keydown="keydown"
  >
    <header class="dialog-heading">
      <h1 id="new-session-title">Neue Session</h1>
      <button type="button" class="button quiet close" aria-label="Dialog schließen" @click="$emit('cancel')">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="fields">
      <p v-if="failure" class="failure" role="alert">{{ failure }}</p>

      <div class="field">
        <span class="caption">Startordner</span>
        <FolderSearch
          ref="folderSearch"
          v-model="input.folder"
          :list="folders"
          :environment-name="environmentName"
        />
      </div>

      <div class="pair">
        <label class="field">
          <span class="caption">Modell</span>
          <select v-model="input.model">
            <option value="">{{ standard(defaults.model) }}</option>
            <option v-for="model in models" :key="model" :value="model">{{ model }}</option>
          </select>
        </label>
        <label class="field">
          <span class="caption">Effort</span>
          <select v-model="input.effort">
            <option value="">{{ standard(defaults.effort) }}</option>
            <option v-for="effort in efforts" :key="effort" :value="effort">{{ effort }}</option>
          </select>
        </label>
      </div>

      <!-- Eine native Auswahlliste könnte bypassPermissions nicht in Rot darstellen. -->
      <fieldset class="field">
        <legend class="caption">Berechtigungsmodus</legend>
        <div class="modes">
          <label>
            <input v-model="input.permissionMode" type="radio" name="permission-mode" value="" />
            {{ standard(defaults.permissionMode) }}
          </label>
          <label
            v-for="mode in permissionModes"
            :key="mode"
            :class="{ danger: mode === 'bypassPermissions' }"
          >
            <input v-model="input.permissionMode" type="radio" name="permission-mode" :value="mode" />
            {{ mode }}
            <span v-if="mode === 'bypassPermissions'">– ohne jede Rückfrage</span>
          </label>
        </div>
      </fieldset>

      <label class="field">
        <span class="caption">Name <small>(optional)</small></span>
        <input v-model="input.name" type="text" autocomplete="off" />
      </label>

      <label class="field">
        <span class="caption">Erste Nachricht <small>(optional)</small></span>
        <textarea v-model="input.prompt" rows="3" autofocus></textarea>
      </label>
    </div>

    <div class="actions">
      <button type="button" class="button quiet" @click="$emit('cancel')">Abbrechen <kbd>Esc</kbd></button>
      <button type="button" class="button primary start" :disabled="!ready" @click="submit">
        Starten <kbd>{{ shortcut?.startShortcut }}</kbd>
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.new-session-dialog {
  width: min(470px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  box-sizing: border-box;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid #45536b;
  border-radius: 12px;
  overflow: auto;
}

.new-session-dialog[open] {
  display: flex;
  flex-direction: column;
}

.new-session-dialog::backdrop {
  background: #0a0d13b8;
}

.dialog-heading,
.actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
  padding: 12px 16px;
}

.dialog-heading {
  border-bottom: 1px solid var(--line);
}

.fields {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 11px;
  padding: 14px 16px;
}

h1 {
  margin: 0;
  font-size: 16px;
}

.close {
  width: 30px;
  height: 30px;
  min-height: 0;
  padding: 0;
}

.failure {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}

.field {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 4px;
  min-width: 0;
}

.caption {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.caption small {
  font-weight: 400;
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

fieldset {
  margin: 0;
  padding: 4px 9px 8px;
  border: 1px solid var(--line);
  border-radius: 7px;
}

legend {
  padding: 0 4px;
}

.modes {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.modes label {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 23px;
  font-size: 12px;
  cursor: pointer;
}

.modes input {
  margin: 0;
  accent-color: var(--accent);
}

.modes .danger {
  color: var(--red);
  font-weight: 600;
}

.danger input {
  accent-color: var(--red);
}

select,
textarea,
.new-session-dialog :deep(input[type='text']) {
  width: 100%;
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  background: var(--inset);
  border: 1px solid #414c5f;
  border-radius: 6px;
}

textarea {
  resize: vertical;
}

.actions {
  justify-content: flex-end;
  flex-wrap: wrap;
  border-top: 1px solid var(--line);
}

kbd {
  padding: 1px 5px;
  font: 11px/1.5 var(--sans);
  white-space: nowrap;
  border: 1px solid currentColor;
  border-radius: 4px;
}
</style>
