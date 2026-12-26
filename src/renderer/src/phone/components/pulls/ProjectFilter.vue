<script setup lang="ts">
/** Das Projekt einer Liste; leer sind es alle. Zur Wahl steht es erst ab zweien. */
import { useRemoteText } from '../../composables/use-remote-text'
import FilterChip from './FilterChip.vue'

defineProps<{ projects: string[] }>()
const project = defineModel<string>({ required: true })
const t = useRemoteText()
</script>

<template>
  <FilterChip
    v-if="projects.length > 1"
    :label="t.project"
    :value="project || undefined"
    :options="projects.map((name) => ({ value: name, name }))"
    @pick="project = $event ?? ''"
  />
</template>
