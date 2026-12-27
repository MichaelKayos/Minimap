<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { useExplorerStore } from '../../stores/explorer'
import LoadingNotice from '../ui/LoadingNotice.vue'

/**
 * Kopf des Datei-Baums: solange gelesen wird, ein Ladehinweis. Gesucht wird über die Suche
 * der App (Mod+P, `/`, app-rahmen/63); „Alle zuklappen“ steht in der Kopfzeile des Bereichs
 * (`SidebarHeading.vue`, app-rahmen/66).
 */
const store = useExplorerStore()
const t = useMessages()
</script>

<template>
  <header v-if="!store.complete">
    <LoadingNotice class="tree-loading" :label="t.files.explorer.readingFolders" />
  </header>
</template>

<style scoped>
header {
  flex-shrink: 0;
}

/* Bündig mit der Kopfzeile bei 16 px (app-rahmen/66). */
.tree-loading {
  padding: 3px 8px 3px 16px;
  font-size: var(--text-s);
}
</style>
