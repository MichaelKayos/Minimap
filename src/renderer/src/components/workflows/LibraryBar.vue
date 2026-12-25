<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSettingsStore } from '../../stores/settings'
import type { LibraryFilter } from '../../workflows/library'
import AppIcon from '../ui/AppIcon.vue'

/** Suche, Filter und Anordnung über den Karten der Bibliothek; Vorlagen haben keinen Filter. */
defineProps<{ templates: boolean }>()
defineEmits<{ refresh: [] }>()
const query = defineModel<string>('query', { required: true })
const filter = defineModel<LibraryFilter>('filter', { required: true })
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const settings = useSettingsStore()
</script>
<template>
  <div class="bar">
    <label class="search"
      ><AppIcon name="search" /><input v-model="query" type="search" :placeholder="l.search" :aria-label="l.search"
    /></label>
    <select v-if="!templates" v-model="filter" :aria-label="l.filter">
      <option value="active">{{ l.all }}</option>
      <option value="published">{{ l.published }}</option>
      <option value="draft">{{ l.drafts }}</option>
      <option value="archived">{{ l.archived }}</option>
    </select>
    <div class="segments segmented" role="group" :aria-label="l.layout">
      <button
        v-for="mode of ['gallery', 'list'] as const"
        :key="mode"
        :aria-label="l[mode]"
        :title="l[mode]"
        :aria-pressed="settings.values.workflowLibraryLayout === mode"
        @click="settings.set('workflowLibraryLayout', mode)"
      >
        <AppIcon :name="mode === 'gallery' ? 'cards' : 'list'" />
      </button>
    </div>
    <button class="button quiet" @click="$emit('refresh')">{{ l.refresh }}</button>
  </div>
</template>
<style scoped>
.bar,
.segments,
.search {
  display: flex;
  align-items: center;
}
.bar {
  margin: 16px 0;
  gap: 8px;
  flex-wrap: wrap;
}
.search {
  position: relative;
  flex: 1;
  min-width: 12rem;
}
.search :deep(svg) {
  position: absolute;
  left: 10px;
  color: var(--muted);
}
.search input {
  padding-left: 34px;
  width: min(100%, 360px);
}
.segments button {
  padding: 4px 8px;
}
</style>
