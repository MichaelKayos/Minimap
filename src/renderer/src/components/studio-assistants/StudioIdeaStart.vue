<script setup lang="ts">
/**
 * „Ideen“ auf der leeren Bühne des Studios (design-studio/09; erweiterungen/31: der Teil `start` des Reiters „Ideen“
 * über `design-studio.tabs`). Vor dem Klick zeigt das Studio die Liste.
 */
import { useMessages } from '../../composables/use-i18n'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'

const ideas = useStudioIdeasStore()
const t = useMessages()
</script>

<template>
  <button type="button" class="button primary" data-idea-open @click="ideas.show()">
    {{ t.studioAssistants.ideas.heading }}
  </button>
</template>
