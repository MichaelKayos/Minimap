<script setup lang="ts">
/** Projekt und Auswahl der Liste. */
import { usePrMessages } from '../../composables/use-pr-messages'
import { pullFilters, type PullFilter } from '../pull-list'
import ProjectFilter from './ProjectFilter.vue'

/** `empty`: Es gibt nichts zu filtern. */
defineProps<{ projects: string[]; empty: boolean }>()
const filter = defineModel<PullFilter>('filter', { required: true })
const project = defineModel<string>('project', { required: true })
const messages = usePrMessages()
</script>

<template>
  <ProjectFilter v-model="project" class="project" :projects="projects" />
  <div v-if="!empty" class="segmented" role="group" :aria-label="messages.pullRequests.filter">
    <button
      v-for="name in pullFilters"
      :key="name"
      type="button"
      :aria-pressed="filter === name"
      @click="filter = name"
    >
      {{ messages.pullRequests.filters[name] }}
    </button>
  </div>
</template>

<style scoped>
.project {
  margin-bottom: 8px;
}

.segmented {
  display: flex;
  margin-bottom: 6px;
}

.segmented > button {
  flex: 1;
  padding: 0 4px;
}
</style>
