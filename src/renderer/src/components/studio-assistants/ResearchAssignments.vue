<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'

const props = defineProps<{ ids: string[] }>()
const personas = usePersonasStore()
const pool = useResearchPoolStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.pool)
const choices = computed(() => {
  const labels = new Map(personas.items.map(({ profile }) => [profile.id, profile.name]))
  for (const id of props.ids) if (!labels.has(id)) labels.set(id, words.value.missingPersona)
  return labels
})
</script>
<template>
  <fieldset v-if="choices.size && !personas.pending" :disabled="pool.pending">
    <legend>{{ words.filter }}</legend>
    <label v-for="[id, name] in choices" :key="id">
      <input
        type="checkbox"
        :data-research-persona="id"
        :checked="ids.includes(id)"
        @click.prevent="pool.link(id, !ids.includes(id))"
      />
      {{ name }} · {{ id.slice(0, 8) }}
    </label>
    <p v-if="pool.linkError" role="alert">{{ words.writeError }} {{ words.error[pool.linkError] }}</p>
  </fieldset>
</template>
<style scoped>
fieldset {
  min-width: 0;
  margin: 6px 0;
  border: 0;
  padding: 0;
}
label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-block: 6px;
}
legend {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
