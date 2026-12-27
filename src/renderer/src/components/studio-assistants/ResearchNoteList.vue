<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import ResearchInsights from './ResearchInsights.vue'
import AppIcon from '../ui/AppIcon.vue'

defineEmits<{ start: [] }>()
const personas = usePersonasStore()
const pool = useResearchPoolStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.pool)
const loading = computed(() => pool.pending && !pool.notes.length)
const count = computed(() => {
  const format = pool.filter === 'unassigned' ? words.value.unassignedCount : words.value.count
  return format(pool.filtered.length)
})
</script>
<template>
  <p v-if="loading" role="status">{{ words.loading }}</p>
  <template v-else-if="pool.error">
    <p role="alert" data-research-error><strong>{{ words.readError }}</strong> {{ words.error[pool.error] }}</p>
    <button type="button" class="button" data-research-retry @click="pool.show()">{{ words.retry }}</button>
  </template>
  <template v-else>
    <template v-if="!pool.notes.length">
      <h4>{{ words.empty }}</h4>
      <p class="quiet">{{ words.local }}</p>
    </template>
    <button type="button" class="button primary" data-research-new :disabled="pool.pending" @click="$emit('start')">
      <AppIcon name="plus" />{{ words.add }}
    </button>
    <template v-if="pool.notes.length">
      <ResearchInsights />
      <div class="actions">
        <strong role="status">{{ count }}</strong>
        <select v-model="pool.filter" :aria-label="words.filter" data-research-filter>
          <option value="all">{{ words.all }}</option>
          <option value="unassigned">{{ words.unassigned }}</option>
          <option v-for="{ profile } in personas.items" :key="profile.id" :value="profile.id">
            {{ profile.name }} · {{ profile.id.slice(0, 8) }}
          </option>
        </select>
      </div>
      <ul class="side-items">
        <li v-for="note in pool.filtered" :key="note.id">
          <button type="button" class="row" :data-research-note="note.id" @click="pool.selected = note">
            <span class="quiet">{{ words.kinds[note.kind] }}</span>
            <strong>{{ note.source }}</strong>
            <span class="truncate">{{ note.text }}</span>
          </button>
        </li>
      </ul>
    </template>
  </template>
</template>
<style scoped>
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: space-between;
}
select {
  max-width: 100%;
}
h4,
p {
  margin: 0;
  font-size: inherit;
}
.quiet {
  font-size: var(--text-s);
  color: var(--muted);
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  padding: 9px;
  width: 100%;
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
}
.row:hover {
  background: var(--hover);
}
</style>
