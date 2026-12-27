<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'

const store = usePersonasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.personas)
const fields = ['name', 'role', 'goal', 'conditions'] as const
</script>
<template>
  <template v-if="store.draft">
    <label v-for="field in fields" :key="field">
      {{ words[field] }}
      <input
        v-if="field === 'name' || field === 'role'"
        v-model="store.draft[field]"
        v-bind="{ ['data-persona-' + field]: '' }"
        required
        maxlength="4000"
        :disabled="store.pending"
      />
      <textarea
        v-else
        v-model="store.draft[field]"
        v-bind="{ ['data-persona-' + field]: '' }"
        rows="3"
        required
        maxlength="4000"
        :disabled="store.pending"
      />
    </label>
  </template>
</template>
<style scoped>
label {
  display: grid;
  gap: 6px;
  min-width: 0;
}
</style>
