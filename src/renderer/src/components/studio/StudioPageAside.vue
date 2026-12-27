<script setup lang="ts">
/**
 * Die rechte Seitenleiste im Studio (`pageAside.studio`, erweiterungen/36): Reiter „Chat“, „Rückmeldungen“ und
 * „Prototypen“, wenn der Platz nicht reicht (design-studio/15), darunter die Vorgabe des Rahmens (Slot, mit `shown`
 * sichtbar) oder, ohne Session in der Leiste, die Karte des aktiven Tabs (design-studio/16).
 */
import { computed } from 'vue'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import { useStudioNotesStore } from '../../stores/studio-notes'
import { useStudioSidebarStore } from '../../stores/studio-sidebar'
import StudioSidebarCard from './StudioSidebarCard.vue'
import StudioSidebarTabs from './StudioSidebarTabs.vue'

/** `occupied`: Die Leiste des Rahmens zeigt eine Session oder Shell. */
const props = defineProps<{ occupied: boolean }>()
const notes = useStudioNotesStore()
const designSystem = useStudioDesignSystemTabStore()
const studioSidebar = useStudioSidebarStore()
const chat = computed(() => !notes.notesInSidebar && !designSystem.prototypesInSidebar)
const card = computed(() => chat.value && !props.occupied && studioSidebar.card !== undefined)
</script>

<template>
  <StudioSidebarTabs />
  <slot :shown="chat && !card" />
  <StudioSidebarCard v-if="card" />
</template>
