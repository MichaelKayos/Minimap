<script setup lang="ts">
/**
 * Der Einstieg der Assistenten im Bereich „Studio“ (design-studio/08): „Interview“ mit der Liste der Interviews,
 * darunter Ideen und Recherche. Ein eigener Reiter des Studios (`builtInTabs`, erweiterungen/36); 31 verschiebt ihn
 * in die Assistenten.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useInterviewsStore } from '../../stores/studio-assistants/interviews'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'
import AppIcon from '../ui/AppIcon.vue'
import InterviewList from './InterviewList.vue'

const interviews = useInterviewsStore()
const ideas = useStudioIdeasStore()
const pool = useResearchPoolStore()
const t = useMessages()
const ideaLabel = computed(() =>
  ideas.pending ? t.value.studioAssistants.ideas.running : t.value.studioAssistants.ideas.heading
)
</script>

<template>
  <button type="button" class="button quiet" data-ideate-studio @click="interviews.open()">
    <AppIcon name="chat" />{{ t.studioAssistants.interview.open }}
  </button>
  <InterviewList />
  <div class="entries">
    <button type="button" class="button" data-idea-open @click="ideas.show()">
      {{ ideaLabel }}
    </button>
    <button type="button" class="button" data-research-open data-studio-tab-entry="research" @click="pool.show()">
      {{ t.studioAssistants.pool.entry }}
    </button>
  </div>
</template>

<style scoped>
.entries {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 4px 12px 12px;
}
.entries .button {
  flex: auto;
  white-space: normal;
}
</style>
