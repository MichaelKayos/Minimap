<script setup lang="ts">
import type { Environment } from '../../../../shared/environment'
import { useStartMessages } from '../../composables/use-start-i18n'
import StartupChecklist from './StartupChecklist.vue'
import { useProjectStartStore } from '../../stores/project-start'
defineProps<{ environment: Environment }>()
const project = useProjectStartStore()
const t = useStartMessages()
</script>

<template>
  <StartupChecklist
    :label="t.environment.app.loadingProject(environment.name)"
    :rows="project.rows"
    :retry="project.retry"
  />
</template>
