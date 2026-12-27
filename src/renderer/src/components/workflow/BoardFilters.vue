<script setup lang="ts">
/**
 * Werkzeugleiste des Boards: Suche, „Nur offene“, „Archiv zeigen“ und Board oder Liste. `focus` springt
 * in die Suche (`/` und Strg+F, suche/07); Strg+F steht als Taste im leeren Feld wie im Feature Backlog.
 */
import { usePageFilter } from '../../composables/use-page-filter'
import { ref } from 'vue'
import { commandKeys } from '../../../../shared/commands'
import { ariaKeys, keyLabel } from '../../../../shared/command-keys'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import AppIcon from '../ui/AppIcon.vue'

/** `archived`: wie viele archiviert sind; ohne gibt es den Schalter „Archiv zeigen“ nicht. */
defineProps<{ archived: number }>()
const navigation = useWorkflowNavigationStore()
const t = useMessages()
const filterKey = commandKeys(api.host.id, 'board-filter')
const searchKeys = commandKeys(api.host.id, 'board-search')
const searchKey = keyLabel(searchKeys)
const shortcuts = `${filterKey} ${ariaKeys(searchKeys)}`

const search = ref<HTMLInputElement>()
defineExpose({ focus: () => search.value?.focus() })

// Solange das Feld zu sehen ist, nimmt es Strg+F (suche/07, Q13).
usePageFilter('board')
</script>

<template>
  <div class="filters">
    <span class="search-field">
      <input
        ref="search"
        v-model="navigation.query"
        type="search"
        class="search"
        :placeholder="t.workflow.board.search"
        :aria-label="t.workflow.board.search"
        :title="t.workflow.board.shortcut(t.workflow.board.search, filterKey)"
        :aria-keyshortcuts="shortcuts"
        data-command="board-filter"
      />
      <kbd v-if="!navigation.query" class="key-hint field-key" aria-hidden="true">{{ searchKey }}</kbd>
    </span>
    <label class="toggle"
      ><input
        :checked="navigation.openOnly"
        type="checkbox"
        @change="navigation.setOpenOnly(($event.target as HTMLInputElement).checked)"
      />
      {{ t.workflow.board.openOnly }}</label
    >
    <label v-if="archived" class="toggle"
      ><input v-model="navigation.showArchived" type="checkbox" /> {{ t.workflow.board.showArchived }}</label
    >
    <div class="layout segmented" role="group" :aria-label="t.workflow.board.layout">
      <button type="button" :aria-pressed="navigation.layout === 'board'" @click="navigation.setLayout('board')">
        <AppIcon name="board" class="small" /> {{ t.workflow.board.layoutBoard }}
      </button>
      <button type="button" :aria-pressed="navigation.layout === 'list'" @click="navigation.setLayout('list')">
        <AppIcon name="list" class="small" /> {{ t.workflow.board.layoutList }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Werkzeugleiste. */
.filters {
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

/*
 * Breite nur nach dem Platz, nie nach dem Inhalt: Sonst rutscht der Filter beim
 * Umschalten unter der Maus weg. Schmaler wird die Suche, bevor die Zeile umbricht.
 */
.search-field {
  flex: 1 1 160px;
  max-width: 300px;
}

.search {
  width: 100%;
  min-width: 0;
  padding-inline-end: 64px;
}

/* Filter als Schalter mit Rahmen; das Kästchen bleibt das Bedienelement für Maus und Tastatur. */
.toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: 34px;
  padding: 0 12px 0 8px;
  color: var(--muted);
  font-size: var(--text-m);
  white-space: nowrap;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.toggle:hover {
  color: var(--text);
  background: var(--hover);
}

.toggle:has(input:checked) {
  color: var(--text);
  background: var(--accent-bg);
  border-color: var(--line-accent);
}

.toggle input {
  margin: 0;
}

.toggle input:focus-visible {
  outline-offset: 2px;
}

/* Board oder Liste: `.segmented` in styles/buttons.css. */
.layout {
  flex-shrink: 0;
  margin-left: auto;
}

.layout button {
  padding: 0 12px 0 8px;
  font-size: var(--text-m);
}

.layout button:focus-visible {
  outline-offset: 1px;
}
</style>
