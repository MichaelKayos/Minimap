<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import AppIcon from '../ui/AppIcon.vue'
const store = usePersonasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.personas)
</script>
<template>
  <p v-if="!store.items.length">{{ words.empty }}</p>
  <button type="button" class="button primary" data-persona-new @click="store.edit()">
    <AppIcon name="plus" />{{ words.add }}
  </button>
  <ul class="side-items">
    <li v-for="item in store.items" :key="item.profile.id">
      <button type="button" class="person" :data-persona-row="item.profile.id" @click="store.selected = item">
        <strong>{{ item.profile.name }}</strong>
        <span>{{ item.profile.role }}</span>
        <span class="quiet">{{ item.profile.id }}</span>
      </button>
    </li>
  </ul>
  <details v-if="store.problems.length">
    <summary>{{ words.problems }} ({{ store.problems.length }})</summary>
    <p v-for="name in store.problems" :key="name">{{ name }}</p>
  </details>
</template>
<style scoped>
.person {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
.quiet {
  color: var(--muted);
  font-size: var(--text-s);
}
.person {
  width: 100%;
  text-align: left;
  background: transparent;
  color: inherit;
  border: 0;
  border-radius: var(--radius-m);
  padding: 8px;
  gap: 2px;
  white-space: normal;
}
.person:hover {
  background: var(--hover);
}
</style>
