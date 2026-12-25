<script setup lang="ts">
// Die Start-Optionen, wenn im Dialog „Neue Session“ Ollama gewählt ist (ollama-integration/08, Entwurf aus dem
// Clickdummy 03): Zustand von Ollama als Wort (`OllamaStartState.vue`, G19), Modell mit seinen Fähigkeiten (G6),
// „Denken“ nur bei Modellen, die mit und ohne können, aus als Vorgabe (G20).
import { computed, watch } from 'vue'
import { ollamaContextOf, type OllamaModel, type OllamaStatus } from '../../../../shared/sessions/ollama'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { ollamaPick, ollamaStartState } from '../../sessions/ollama-start'
import { useSettingsStore } from '../../stores/settings'
import { memoryText } from '../../util/memory-text'
import OllamaStartState from './OllamaStartState.vue'

const props = defineProps<{ status: OllamaStatus; preferred: string | null; locked: boolean }>()
const emit = defineEmits<{ recheck: [] }>()
const model = defineModel<string>('model', { required: true })
const think = defineModel<boolean>('think', { required: true })
const messages = useMessages()
const t = computed(() => messages.value.sessionDialogs.newSession.ollama)
const settings = useSettingsStore()

const state = computed(() => ollamaStartState(props.status))
const models = computed(() => props.status.models)
/** Dann ist nichts vorgewählt, und die leere Wahl braucht ihren Eintrag. */
const cloudOnly = computed(() => models.value.every((item) => item.cloud))
const chosen = computed(() => models.value.find((item) => item.name === model.value))
const canThink = computed(() => (chosen.value?.thinking && !chosen.value.thinksAlways) ?? false)

/** Was das gewählte Modell ausmacht: „Nur Chat“ ohne Werkzeuge hervorgehoben, Größe und Kontext (`num_ctx`, G7). */
const facts = computed(() => {
  const item = chosen.value
  if (!item) return []
  const context = ollamaContextOf(settings.values.ollamaContexts, item.name)
  return [
    ...(item.cloud ? [{ text: t.value.abilities.cloud, strong: true }] : []),
    ...(item.tools ? [] : [{ text: t.value.abilities.chatOnly, strong: true }]),
    { text: memoryText(item.size), strong: false },
    { text: t.value.context(context.toLocaleString(currentLocale())), strong: false }
  ]
})

watch(
  models,
  (items) => {
    const next = ollamaPick(items, model.value, props.preferred)
    if (next !== model.value) model.value = next
  },
  { immediate: true }
)
watch(canThink, (able) => {
  if (!able) think.value = false
})

function abilities(item: OllamaModel): string {
  const { tools, chatOnly, cloud } = t.value.abilities
  return [item.tools ? tools : chatOnly, ...(item.cloud ? [cloud] : [])].join(' · ')
}
</script>

<template>
  <div class="ollama-options">
    <OllamaStartState :state="state" :locked="locked" @recheck="emit('recheck')" />
    <div v-if="models.length" class="option-row">
      <label class="field model">
        <span class="caption">{{ t.model }}</span>
        <select v-model="model" class="ollama-model" :disabled="locked">
          <option v-if="cloudOnly" value="" disabled>{{ messages.nativeOptions.choose }}</option>
          <option v-for="item in models" :key="item.name" :value="item.name">
            {{ item.name }} — {{ abilities(item) }}
          </option>
        </select>
      </label>
      <label v-if="canThink" class="think">
        <input v-model="think" type="checkbox" :disabled="locked" />
        <span>{{ t.think }}</span>
      </label>
    </div>
    <p v-if="facts.length" class="model-facts">
      <span v-for="fact in facts" :key="fact.text" :class="{ 'chat-only': fact.strong }">{{ fact.text }}</span>
    </p>
  </div>
</template>

<style scoped>
.ollama-options {
  display: grid;
  gap: 8px;
  min-width: 0;
  grid-column: 1 / -1;
}

.option-row {
  display: flex;
  align-items: end;
  gap: 12px;
}

.option-row .model {
  flex: 1;
  min-width: 0;
}

.option-row select {
  width: 100%;
}

.think {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
}

.model-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.chat-only {
  color: var(--text);
  font-weight: 600;
}
</style>
