<script setup lang="ts">
/** Werkzeugleiste des Boards: Suche, „Nur offene“, „Archiv zeigen“ und Board oder Liste. `focus` springt in die Suche. */
import { ref } from 'vue'
import { commandKeys } from '../../../../shared/commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import AppIcon from '../ui/AppIcon.vue'

/** `archived`: wie viele archiviert sind; ohne gibt es den Schalter „Archiv zeigen“ nicht. */
defineProps<{ archived: number }>()
const navigation = useWorkflowNavigationStore()
const t = useMessages()
const filterKey = commandKeys(api.host.id, 'board-filter')

const search = ref<HTMLInputElement>()
defineExpose({ focus: () => search.value?.focus() })
</script>

<template>
  <div class="filters">
    <input
      ref="search"
      v-model="navigation.query"
      type="search"
      class="search"
      :placeholder="t.workflow.board.search"
      :aria-label="t.workflow.board.search"
      :title="t.workflow.board.shortcut(t.workflow.board.search, filterKey)"
      :aria-keyshortcuts="filterKey"
      data-command="board-filter"
    />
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
    <div class="layout" role="group" :aria-label="t.workflow.board.layout">
      <button type="button" :aria-pressed="navigation.layout === 'board'" @click="navigation.setLayout('board')">
        <AppIcon name="board" /> {{ t.workflow.board.layoutBoard }}
      </button>
      <button type="button" :aria-pressed="navigation.layout === 'list'" @click="navigation.setLayout('list')">
        <AppIcon name="list" /> {{ t.workflow.board.layoutList }}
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
.filters .search {
  flex: 1 1 160px;
  max-width: 300px;
  min-width: 0;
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
  cursor: pointer;
}

.toggle input:focus-visible {
  outline-offset: 2px;
}

/* Board oder Liste: ein Segmentschalter wie eine Rille, der gewählte Teil hebt sich ab. */
.layout {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  margin-left: auto;
  padding: 2px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.layout button {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 12px 0 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-m);
  cursor: pointer;
}

.layout button .ui-icon {
  width: 14px;
  height: 14px;
}

.layout button:hover:not([aria-pressed='true']) {
  color: var(--text);
  background: var(--hover);
}

.layout button[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
  border-color: var(--line-accent);
}

.layout button:focus-visible {
  outline-offset: 1px;
}
</style>
