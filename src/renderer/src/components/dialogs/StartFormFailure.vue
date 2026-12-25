<script setup lang="ts">
/** Oben im Dialog „Neue Session“: warum die Angaben für den Start im Terminal nicht zu lesen sind; ohne Fehler nichts. */
import type { ReadableError } from '../../errors/readable-error'
import ErrorDetails from '../ui/ErrorDetails.vue'

defineProps<{ failure: ReadableError | undefined }>()
</script>

<template>
  <div v-if="failure" class="failure" role="alert">
    {{ failure.text }}
    <ErrorDetails :error="failure" />
  </div>
</template>

<style scoped>
.failure {
  margin: 0;
  color: var(--red);
  overflow-wrap: anywhere;
}
</style>
