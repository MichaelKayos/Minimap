<script setup lang="ts">
// Das lokale Modell eines Agenten (agent-inbox/61): der Zustand von Ollama wie im Dialog „Neue Session“ und die Wahl
// unter den Modellen, die Werkzeuge aufrufen können. Vorgewählt ist keines: Ein Standardmodell hat Ollama nicht, und
// eines aus der Cloud bekäme die Dateien des Projekts, ohne dass jemand es gewählt hat.
import { computed, onMounted, shallowRef } from 'vue'
import type { OllamaStatus } from '../../../../shared/sessions/ollama'
import { api } from '../../app/api'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import { learnOllamaModels } from '../../composables/use-ollama-tools'
import { isCloudModel } from '../../sessions/ollama-cloud'
import { ollamaStartState } from '../../sessions/ollama-start'
import OllamaStartState from '../dialogs/OllamaStartState.vue'

const model = defineModel<string>({ required: true })
const t = useInboxProfileMessages()
const status = shallowRef<OllamaStatus>()
const names = computed(() => (status.value?.models ?? []).filter(({ tools }) => tools).map(({ name }) => name))
/** Ohne Wahl leer: So nimmt das Formular sie nicht an. */
const chosen = computed({
  get: () => (model.value === 'default' ? '' : model.value),
  set: (name) => (model.value = name)
})
/** Ein gespeichertes Modell bleibt sichtbar, auch wenn es nicht mehr da ist. */
const missing = computed(() => !!status.value && model.value !== 'default' && !names.value.includes(model.value))
const known = computed(() => [...(missing.value || !status.value ? [model.value] : []), ...names.value])

async function load(): Promise<void> {
  status.value = await api.ollama.status().catch(() => undefined)
  learnOllamaModels(status.value?.models ?? [])
}
const label = (name: string) => (isCloudModel(name) ? `${name} · ${t.value.inboxProfile.cloud}` : name)
onMounted(load)
</script>

<template>
  <div class="local">
    <OllamaStartState v-if="status" :state="ollamaStartState(status)" :locked="false" @recheck="load" />
    <label v-if="known.some((name) => name !== 'default')" class="field">
      <span class="caption">{{ t.inboxProfile.model }}</span>
      <select v-model="chosen" name="local-model" required>
        <option value="" disabled>{{ t.nativeOptions.choose }}</option>
        <option v-for="name in known.filter((item) => item !== 'default')" :key="name" :value="name">
          {{ label(name) }}
        </option>
      </select>
    </label>
    <p v-if="missing" class="meta" data-model-missing>{{ t.inbox.delivery.reasons['model-missing'] }}</p>
  </div>
</template>

<style scoped>
.local {
  display: grid;
  gap: 8px;
  min-width: 0;
}
</style>
