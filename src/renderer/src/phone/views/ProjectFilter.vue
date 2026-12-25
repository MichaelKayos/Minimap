<script setup lang="ts">
/** Das Projekt einer Liste; leer sind es alle. Zur Wahl steht es erst ab zweien. */
import { useRemoteText } from '../composables/use-remote-text'

defineProps<{ projects: string[] }>()
const project = defineModel<string>({ required: true })
const t = useRemoteText()
</script>

<template>
  <select v-if="projects.length > 1" v-model="project" class="project" :aria-label="t.project">
    <option value="">{{ t.allProjects }}</option>
    <option v-for="name in projects" :key="name">{{ name }}</option>
  </select>
</template>

<style scoped>
.project {
  width: 100%;
}
</style>
