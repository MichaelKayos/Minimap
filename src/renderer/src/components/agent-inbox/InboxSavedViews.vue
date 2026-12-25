<script setup lang="ts">
import { computed, ref } from 'vue'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import type { SavedView } from '../../../../shared/agent-inbox/view-memory'
import AppIcon from '../ui/AppIcon.vue'
const emit = defineEmits<{ close: [] }>()
const memory = useInboxViewStore()
const t = useInboxProfileMessages()
const words = computed(() => t.value.inbox.view)
const saved = computed(() => memory.state.saved ?? [])
const prefs = computed(() => memory.preferences)
const labels = computed(() =>
  [...new Set(Object.values(memory.state.labels ?? {}).flatMap((rows) => rows.map((row) => row.name)))].sort()
)
const name = ref('')
function remove(view: SavedView) {
  memory.update({ kind: 'saved', views: saved.value.filter((v) => v.name !== view.name) })
}
function save() {
  const title = name.value.trim()
  if (!title || saved.value.some((view) => view.name === title) || saved.value.length >= 40) return
  const { filter, search, label } = prefs.value
  const view = { name: title, filter: filter ?? 'all', search, label }
  memory.update({ kind: 'saved', views: [...saved.value, view] })
  name.value = ''
}
function choose(view: SavedView) {
  memory.configure({
    tab: 'messages',
    filter: view.filter,
    search: view.search,
    label: view.label,
    selected: null,
    action: null,
    details: false,
    conversation: false,
    listTop: 0
  })
  emit('close')
}
function applyLabel(event: Event) {
  if (event.target instanceof HTMLSelectElement)
    memory.configure({
      label: event.target.value || undefined,
      filter: 'all',
      selected: null,
      action: null,
      conversation: false,
      details: false,
      listTop: 0
    })
}
</script>
<template>
  <label v-if="labels.length" class="row"
    >{{ words.labels }}
    <select class="inbox-select" :value="prefs.label ?? ''" @change="applyLabel">
      <option value="">{{ t.inbox.filters.all }}</option>
      <option v-for="label in labels" :key="label">{{ label }}</option>
    </select>
  </label>
  <details>
    <summary>{{ words.saved }} · {{ saved.length }}</summary>
    <div v-for="view in saved" :key="view.name" class="row">
      <button class="button quiet" @click="choose(view)">{{ view.name }}</button>
      <button class="icon-button" :aria-label="t.inbox.searchTools.remove(view.name)" @click="remove(view)">
        <AppIcon name="close" />
      </button>
    </div>
    <form class="row" @submit.prevent="save">
      <input
        v-model="name"
        maxlength="48"
        name="saved-view"
        :placeholder="words.viewName"
        :aria-label="words.viewName"
      />
      <button
        class="button"
        :disabled="!name.trim() || saved.some((v) => v.name === name.trim()) || saved.length >= 40"
      >
        {{ t.inboxProfile.save }}
      </button>
    </form>
  </details>
</template>
<style scoped>
details {
  padding-block: 12px;
  border-top: 1px solid var(--line);
}
summary {
  cursor: pointer;
  font-size: var(--text-m);
  font-weight: 600;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-block: 8px;
  flex-wrap: wrap;
}
input {
  flex: 1;
  min-width: 0;
  padding: 8px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  font: inherit;
}
select {
  max-width: 100%;
}
</style>
