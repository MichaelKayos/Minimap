<script setup lang="ts">
/**
 * Platzhalter einer Seite des Hauptbereichs, deren Code noch lädt (MainPages.vue,
 * workflow-board/56): allgemein, weil die Seite selbst noch nichts sagen kann, und
 * mittig im ganzen Hauptbereich.
 */
import { useMessages } from '../../composables/use-i18n'
import LoadingNotice from '../ui/LoadingNotice.vue'

const t = useMessages()
</script>

<template>
  <div class="page-loading">
    <LoadingNotice :label="t.environment.view.pageLoading" />
  </div>
</template>

<style scoped>
.page-loading {
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
}
</style>
