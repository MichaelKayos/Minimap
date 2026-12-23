<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { PersonaDraft, PersonaRevision } from '../../../../shared/contract/personas'
import { useMessages } from '../../composables/use-i18n'
import { usePersonasStore } from '../../stores/studio-assistants/personas'
const props = defineProps<{ revision: PersonaRevision | undefined; number: number }>()
const store = usePersonasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.personas)
const saved = shallowRef<PersonaDraft>()
async function restore() {
  if (props.revision) saved.value = await store.edit(props.revision, saved.value)
}
</script>
<template>
  <div v-if="saved" class="decision">
    <p role="status">{{ words.existing }} · {{ saved.profile.name }}</p>
    <button type="button" class="button" data-persona-resume :disabled="store.pending" @click="store.edit()">
      {{ words.resume }}
    </button>
    <button type="button" class="button" data-persona-replace :disabled="store.pending" @click="restore">
      {{ words.replace }} · v{{ number }}
    </button>
    <button type="button" class="text-button" :disabled="store.pending" @click="saved = undefined">
      {{ t.studioAssistants.pool.cancel }}
    </button>
  </div>
  <button v-else type="button" class="button" data-persona-restore :disabled="store.pending" @click="restore">
    {{ words.restore }} · v{{ number }}
  </button>
</template>
<style scoped>
.decision {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
}
.decision button {
  white-space: normal;
}
</style>
