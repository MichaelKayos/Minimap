<script setup lang="ts">
/**
 * Reicht der Platz nicht für Seite, Spalte und Chat, teilen sich Chat und
 * Rückmeldungen die rechte Leiste (design-studio/15, N6): Reiter „Chat“ und
 * „Rückmeldungen (n)“, am Designsystem dazu „Prototypen (n)“
 * (design-systems/07, D25). Die Seite wird so nie verdeckt. Pfeiltasten wechseln.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import { useStudioNotesStore } from '../../stores/studio-notes'
import StudioDesignSystemPrototypes from './StudioDesignSystemPrototypes.vue'
import StudioNotesColumn from './StudioNotesColumn.vue'
import StudioSegmentTabs from './StudioSegmentTabs.vue'

const store = useStudioNotesStore()
const designSystem = useStudioDesignSystemTabStore()
const t = useMessages()
const tabs = computed(() => [
  { key: 'chat' as const, label: t.value.studio.notes.chat },
  { key: 'notes' as const, label: t.value.studio.notes.heading(store.count) },
  ...(designSystem.open
    ? [{ key: 'prototypes' as const, label: t.value.studio.designSystems.column.prototypes(designSystem.rows.length) }]
    : [])
])
</script>

<template>
  <StudioSegmentTabs v-if="store.inSidebar" v-model="store.sidebarTab" :tabs="tabs" :label="t.studio.notes.tabs" />
  <StudioNotesColumn v-if="store.notesInSidebar" in-sidebar />
  <StudioDesignSystemPrototypes v-else-if="designSystem.prototypesInSidebar" in-sidebar />
</template>
