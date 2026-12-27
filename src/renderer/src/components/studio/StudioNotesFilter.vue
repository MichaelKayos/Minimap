<script setup lang="ts">
/**
 * Filter der Spalte „Rückmeldungen“ (design-studio/15, C10): Seite, Prototyp
 * oder alle, Offen/Erledigt und Suche, darunter die Zahl der gezeigten und der
 * gewählten, aber ausgeblendeten Rückmeldungen.
 */
import { computed } from 'vue'
import type { NotesScope, NotesStatus } from '../../studio/notes'
import { useMessages } from '../../composables/use-i18n'
import { useStudioNotesStore } from '../../stores/studio-notes'

const store = useStudioNotesStore()
const t = useMessages()
const words = computed(() => t.value.studio.notes)
const scopes: NotesScope[] = ['page', 'prototype', 'all']
const statuses: NotesStatus[] = ['active', 'done', 'all']
const valueOf = (event: Event): string => (event.target as HTMLInputElement | HTMLSelectElement).value
const count = computed(() => {
  const shown = words.value.count(store.visible.length)
  return store.hiddenSelected ? `${shown} · ${words.value.hiddenSelected(store.hiddenSelected)}` : shown
})
</script>

<template>
  <div class="tools">
    <select
      :value="store.filter.scope"
      :aria-label="words.scope.label"
      data-notes-scope
      @change="store.setFilter({ scope: valueOf($event) as NotesScope })"
    >
      <option v-for="scope in scopes" :key="scope" :value="scope">{{ words.scope[scope] }}</option>
    </select>
    <select
      :value="store.filter.status"
      :aria-label="words.status.label"
      data-notes-status
      @change="store.setFilter({ status: valueOf($event) as NotesStatus })"
    >
      <option v-for="status in statuses" :key="status" :value="status">{{ words.status[status] }}</option>
    </select>
    <input
      type="search"
      :value="store.filter.query"
      :placeholder="words.search"
      :aria-label="words.searchLabel"
      data-notes-search
      @input="store.setFilter({ query: valueOf($event) })"
    />
  </div>
  <div class="count">{{ count }}</div>
</template>

<style scoped>
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 10px 8px;
}

/* Farbe, Rahmen und der Pfeil der Auswahl: styles/fields.css; hier nur kleiner (Clickdummy `.col-tools`). */
.tools select,
.tools input {
  min-height: 28px;
  padding-block: 2px;
  font-size: var(--text-s);
}

/* Der Pfeil aus fields.css 4 px näher am Rand, passend zum kleineren Feld. */
.tools select {
  padding-right: 24px;
  background-position:
    right 13px center,
    right 7px center;
}

.tools input {
  flex: 1 1 120px;
  min-width: 0;
}

.count {
  padding: 0 20px 6px;
  color: var(--hidden);
  font-size: var(--text-s);
}
</style>
