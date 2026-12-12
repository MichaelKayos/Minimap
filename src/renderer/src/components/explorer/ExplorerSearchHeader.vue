<script setup lang="ts">
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { shortcutsFor } from '../../menus/shortcuts'
import { useDialogsStore } from '../../stores/dialogs'
import { useExplorerStore } from '../../stores/explorer'
import LoadingNotice from '../ui/LoadingNotice.vue'

/** Kopf des Datei-Baums: „Datei suchen“, daneben ein Platz für die Seitenleiste, und solange gelesen wird, ein Ladehinweis. */
const store = useExplorerStore()
const dialogs = useDialogsStore()
const t = useMessages()
const searchShortcut = shortcutsFor(api.host).command('file-search')
</script>

<template>
  <header>
    <!-- Wie „Session suchen“ im anderen Reiter: öffnet die Dateisuche (Strg+P). -->
    <div class="search-row">
      <button
        class="search-trigger"
        type="button"
        :aria-label="t.files.explorer.searchFile"
        :title="t.files.explorer.searchFileShortcut(searchShortcut)"
        @click="dialogs.openSearch"
      >
        <svg class="line-icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="4.7" />
          <path d="m12 12 4 4" />
        </svg>
        <span class="truncate">{{ t.files.explorer.searchFile }}</span>
        <kbd class="key-hint" aria-hidden="true">{{ searchShortcut }}</kbd>
      </button>
      <!-- Rechts neben der Suche: „Alle zuklappen“ der Seitenleiste (SidePanel.vue). -->
      <slot name="beside-search" />
    </div>
    <LoadingNotice v-if="!store.complete" class="tree-loading" :label="t.files.explorer.readingFolders" />
  </header>
</template>

<style scoped>
header {
  flex-shrink: 0;
}

/* Sieht aus wie das Suchfeld im Session-Baum (SessionTreeSearch.vue). */
.search-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 12px;
}

.search-trigger {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 35px;
  margin: 0;
  padding: 0 8px;
  color: var(--muted);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.search-trigger:hover {
  border-color: var(--line-hover);
}

.search-trigger:focus-visible {
  border-color: var(--line-accent);
  outline: none;
}

.search-trigger span {
  flex: 1;
  min-width: 0;
}

.tree-loading {
  padding: 3px 8px;
  font-size: var(--text-s);
}
</style>
