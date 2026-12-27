<script setup lang="ts">
import { computed, ref, onMounted, onScopeDispose, shallowRef } from 'vue'
import type { HistoryAction, LocalVersion } from '../../../../shared/markdown-history'
import { useMessages, currentLocale } from '../../composables/use-i18n'
import { useEditingStore } from '../../stores/editing'
import HistoryComparison from './HistoryComparison.vue'
import HistoryRetention from './HistoryRetention.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ path: string; text: string }>()
const emit = defineEmits<{ restore: [text: string]; close: []; compare: [] }>()
const t = useMessages()
const labels = computed(() => t.value.files.history)
const editing = useEditingStore()
const busy = ref(false)
const name = ref('')
const entries = shallowRef<LocalVersion[]>([])
const selected = ref<string>()
const version = ref<string>()
const error = ref<'unavailable' | 'missing' | 'full' | 'changed'>()
const dates = computed(() => new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'medium', timeStyle: 'medium' }))
let requestId = 0
onScopeDispose(() => requestId++)

async function run(input: HistoryAction) {
  const request = ++requestId
  busy.value = true
  error.value = undefined
  const result = await editing.history(input).catch(() => undefined)
  if (request !== requestId) return
  busy.value = false
  if (!result || 'reason' in result) {
    error.value = result?.reason ?? 'unavailable'
    return
  }
  entries.value = result.entries
  if (input.action === 'restore') {
    if (input.current !== props.text || result.text === undefined) {
      error.value = 'changed'
      return
    }
    emit('restore', result.text)
    emit('close')
    return
  }
  if (input.action === 'name') name.value = ''
  version.value = result.text
  selected.value = input.action === 'open' ? input.id : undefined
}

onMounted(() => void run({ action: 'list', path: props.path }))
/** Nach „Übernehmen“ der Aufbewahrung: Ältere Stände können entfallen sein. */
function reload() {
  void run({ action: 'list', path: props.path })
}
</script>

<template>
  <ModalDialog class="modal-dialog version-dialog" :aria-label="labels.title" return-focus @close="emit('close')">
    <header>
      <h2>{{ labels.title }}</h2>
      <button type="button" class="button compare-document" @click="emit('compare')">
        {{ t.files.comparison.title }}
      </button>
      <button
        class="button quiet square"
        type="button"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <p class="file">{{ path }}</p>
    <p v-if="error" class="version-error" role="alert">{{ labels[error] }}</p>
    <form class="version-save" @submit.prevent="run({ action: 'name', path, name: name.trim(), text })">
      <input
        v-model="name"
        class="version-name"
        :aria-label="labels.name"
        :placeholder="labels.name"
        required
        maxlength="100"
      />
      <button class="button" type="submit" :disabled="busy || !name.trim()">{{ labels.create }}</button>
    </form>
    <p v-if="busy" role="status">{{ labels.loading }}</p>
    <p v-else-if="!entries.length">{{ labels.empty }}</p>
    <div v-if="entries.length" class="versions">
      <button
        type="button"
        v-for="entry in entries"
        :key="entry.id"
        class="button quiet version-row"
        :aria-pressed="selected === entry.id"
        :disabled="busy"
        @click="run({ action: 'open', path, id: entry.id })"
      >
        <strong>{{ entry.name ?? labels[entry.kind] }}</strong>
        <span>{{ dates.format(entry.at) }}</span>
      </button>
    </div>
    <HistoryComparison
      v-if="selected && version !== undefined"
      :key="selected"
      :busy="busy"
      :version="version"
      :text="text"
      @restore="run({ action: 'restore', path, id: selected, current: text })"
      @remove="run({ action: 'remove', path, id: selected })"
    />
    <details>
      <summary>{{ labels.settings }}</summary>
      <HistoryRetention class="retention" :busy="busy" note @applied="reload" />
    </details>
  </ModalDialog>
</template>

<style scoped>
.version-dialog[open] {
  width: min(800px, calc(100vw - 32px));
  max-height: 85vh;
  padding: 18px;
  overflow: auto;
  white-space: normal;
}
header,
form,
.version-row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
h2,
p {
  margin: 0 0 10px;
}
h2 {
  font-size: var(--text-l);
}
.file,
.version-row span {
  color: var(--muted);
  overflow-wrap: anywhere;
}
.version-name {
  flex: 1;
  min-width: 0;
}
.versions {
  margin-block: 12px;
  max-height: 22vh;
  overflow: auto;
  padding: 5px;
  border-block: 1px solid var(--line);
}
.version-row {
  width: 100%;
  text-align: left;
  overflow-wrap: anywhere;
  white-space: normal;
}
.version-row[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}
details {
  margin-top: 16px;
}
summary {
  cursor: pointer;
}
.retention {
  margin-top: 10px;
}
.version-error {
  color: var(--red);
}
</style>
