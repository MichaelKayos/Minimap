<script setup lang="ts">
/**
 * Die Spalte neben der Seite (design-studio/15, N6): am Designsystem als Tab
 * „Notizen“ und „Prototypen (n)“ (design-systems/07), sonst „Rückmeldungen“.
 */
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import StudioDesignSystemColumn from './StudioDesignSystemColumn.vue'
import StudioNotesColumn from './StudioNotesColumn.vue'

const designSystem = useStudioDesignSystemTabStore()
</script>

<template>
  <StudioDesignSystemColumn v-if="designSystem.open" />
  <StudioNotesColumn v-else />
</template>
