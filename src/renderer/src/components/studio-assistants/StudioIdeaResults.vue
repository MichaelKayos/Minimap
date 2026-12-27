<script setup lang="ts">
import { computed } from 'vue'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'
import { useMessages } from '../../composables/use-i18n'
import StudioIdeaHistory from './StudioIdeaHistory.vue'
import AppIcon from '../ui/AppIcon.vue'
const store = useStudioIdeasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.ideas)
const emit = defineEmits<{ add: [text: string] }>()
function canInsert(text: string) {
  return !store.pending && store.draft.length + text.length + (store.draft ? 1 : 0) <= 4000
}
</script>
<template>
  <div v-if="store.research" class="research">
    <div class="line">
      <strong role="status" data-idea-research-status>{{ words.status[store.research.status] }}</strong>
      <button
        v-if="store.research.status === 'running' && !store.pending"
        type="button"
        class="icon-button"
        :title="words.stop"
        :aria-label="words.stop"
        @click="store.stopResearch()"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <div v-for="(insight, index) in store.research.insights" :key="index">
      <p>{{ insight }}</p>
      <button
        v-if="store.current"
        type="button"
        class="text-button"
        :disabled="!canInsert(insight)"
        data-idea-insight
        @click="emit('add', insight)"
      >
        {{ words.add }}
      </button>
    </div>
  </div>
  <p v-else-if="store.current || !store.includeResearch" class="quiet" data-idea-research-status>{{ words.off }}</p>
  <StudioIdeaHistory />
</template>
<style scoped src="./studio-ideas.css"></style>
