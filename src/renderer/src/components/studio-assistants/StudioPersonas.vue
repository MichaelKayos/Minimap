<script setup lang="ts">
import { computed, watch } from 'vue'
import { fileReasonText } from '../../../../shared/file-problem'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
import { useEnvironmentStore } from '../../stores/environment'
import PersonaVersions from './PersonaVersions.vue'
import PersonaEditor from './PersonaEditor.vue'
import PersonaList from './PersonaList.vue'

import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
defineEmits<{ notes: [id: string, create: boolean] }>()
const pool = useResearchPoolStore()
const store = usePersonasStore()
const env = useEnvironmentStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.personas)
const common = computed(() => t.value.studioAssistants.pool)
const unavailable = computed(() => pool.pending || store.pending || !!pool.error)
const noteCount = computed(() => {
  const id = store.selected?.profile.id
  return id ? pool.notes.filter((n) => n.personaIds?.includes(id)).length : 0
})
const fields = ['role', 'goal', 'conditions'] as const
const error = computed(() => {
  const reason = store.error
  if (!reason) return ''
  if (reason === 'unavailable') return common.value.error.unavailable
  if (reason === 'changed') return words.value.conflict
  return fileReasonText(reason, t.value.failures.file)
})
watch(
  () => env.environment?.path,
  () => void store.load(),
  { immediate: true }
)
</script>
<template>
  <p v-if="error" role="alert">{{ error }}</p>
  <PersonaEditor v-if="store.draft" />
  <article v-else-if="store.selected">
    <button
      class="text-button"
      type="button"
      data-persona-list
      :disabled="store.pending"
      @click="store.selected = undefined"
    >
      {{ common.list }}
    </button>
    <h4>{{ store.selected.profile.name }}</h4>
    <span class="quiet">{{ common.identifier }} {{ store.selected.profile.id }}</span>
    <dl>
      <template v-for="field in fields" :key="field">
        <dt>{{ words[field] }}</dt>
        <dd>{{ store.selected.profile[field] }}</dd>
      </template>
    </dl>
    <PersonaVersions :key="store.selected.version" :history="store.history(store.selected)" />
    <button class="button" :disabled="store.pending" type="button" data-persona-edit @click="store.edit()">
      {{ words.edit }}
    </button>
    <button
      type="button"
      class="button"
      data-persona-add-note
      :disabled="unavailable"
      @click="$emit('notes', store.selected.profile.id, true)"
    >
      {{ common.add }}
    </button>
    <button
      type="button"
      class="text-button"
      data-persona-notes
      :disabled="unavailable"
      @click="$emit('notes', store.selected.profile.id, false)"
    >
      {{ common.count(noteCount) }}
    </button>
  </article>
  <p v-else-if="store.pending" role="status">{{ common.loading }}</p>
  <button v-else-if="error" type="button" class="button" @click="store.load()">{{ common.retry }}</button>
  <PersonaList v-else />
</template>
<style scoped>
article {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
}
h4,
p,
dl,
dd {
  margin: 0;
}
dd,
h4 {
  white-space: pre-wrap;
  user-select: text;
}
dd {
  margin-bottom: 10px;
}
dt,
.quiet {
  color: var(--muted);
  font-size: var(--text-s);
}
.text-button {
  justify-self: start;
}
</style>
