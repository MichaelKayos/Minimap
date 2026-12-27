<script setup lang="ts">
/**
 * Die Spalte neben der Musterseite (design-systems/07, D25, N6): Reiter
 * „Rückmeldungen (n)“ und „Prototypen (n)“ statt des Kopfs der Spalte;
 * Rückmeldungen, Aufträge und Review sind dieselben wie an jedem Prototyp (D9).
 * Zuklappen wie bei der Spalte „Rückmeldungen“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import { useStudioNotesStore } from '../../stores/studio-notes'
import AppIcon from '../ui/AppIcon.vue'
import StudioDesignSystemPrototypes from './StudioDesignSystemPrototypes.vue'
import StudioNotesColumn from './StudioNotesColumn.vue'
import StudioSegmentTabs from './StudioSegmentTabs.vue'

const store = useStudioDesignSystemTabStore()
const notes = useStudioNotesStore()
const t = useMessages()
const tabs = computed(() => [
  { key: 'notes' as const, label: t.value.studio.notes.heading(notes.count) },
  { key: 'prototypes' as const, label: t.value.studio.designSystems.column.prototypes(store.rows.length) }
])
</script>

<template>
  <div class="ds-column" data-design-system-column>
    <StudioSegmentTabs v-model="store.column" :tabs="tabs" :label="t.studio.designSystems.column.tabs">
      <button
        type="button"
        class="icon-button"
        :aria-label="t.studio.notes.close"
        :title="t.studio.notes.close"
        @click="notes.columnClosed = true"
      >
        <AppIcon name="close" />
      </button>
    </StudioSegmentTabs>
    <StudioNotesColumn v-if="store.column === 'notes'" in-sidebar />
    <StudioDesignSystemPrototypes v-else in-sidebar />
  </div>
</template>

<style scoped>
.ds-column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  background: var(--sidebar);
  border-left: 1px solid var(--line);
}
</style>
