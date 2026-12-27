<script setup lang="ts">
// Entwurf ollama-integration/03, zieht nach src/renderer/src/components/dialogs/ (neben NewAgentOptions.vue): die
// Start-Optionen, wenn im Dialog „Neue Session“ der Anbieter Ollama gewählt ist. Zustand von Ollama als Wort (G19),
// Modell mit seinen Fähigkeiten (G6), „Denken“ nur bei Modellen mit thinking, aus als Vorgabe (G20).
import { computed, ref, watch } from 'vue'
import { useOllamaTexts } from './texte'
import { suggestedModel, type OllamaModel, type OllamaState } from './modelle'

const props = defineProps<{ state: OllamaState; models: OllamaModel[] }>()
const emit = defineEmits<{ recheck: []; copy: [text: string] }>()
const model = defineModel<string>('model', { required: true })
const think = defineModel<boolean>('think', { required: true })
const t = useOllamaTexts()

const chosen = computed(() => props.models.find((item) => item.name === model.value))
const canThink = computed(() => chosen.value?.abilities.includes('thinking') ?? false)
const chatOnly = computed(() => chosen.value !== undefined && !chosen.value.abilities.includes('tools'))
const blocked = computed(() => props.state === 'missing' || props.state === 'stopped' || props.state === 'empty')
const command = computed(() => {
  if (props.state === 'stopped') return 'ollama serve'
  if (props.state === 'empty' || props.state === 'no-tools') return 'ollama pull ' + suggestedModel
  return undefined
})
const copied = ref(false)

watch(
  () => props.models,
  (models) => {
    if (!models.some((item) => item.name === model.value)) model.value = models[0]?.name ?? ''
  },
  { immediate: true }
)
watch(canThink, (able) => {
  if (!able) think.value = false
})

function abilities(item: OllamaModel): string {
  const words = t.value.start.abilities
  return item.abilities.includes('tools') ? words.tools : words.chatOnly
}

function copy(): void {
  if (!command.value) return
  emit('copy', command.value)
  copied.value = true
}
</script>

<template>
  <div class="ollama-options">
    <p v-if="state !== 'ready'" class="ollama-state" role="status">
      <span class="state-dot" :class="{ blocked }" aria-hidden="true"></span>
      <strong>{{ t.start.states[state] }}</strong>
      <a v-if="state === 'missing'" href="https://ollama.com/download" target="_blank" rel="noreferrer">{{
        t.start.install
      }}</a>
      <button type="button" class="button quiet" @click="emit('recheck')">{{ t.start.recheck }}</button>
    </p>
    <div v-if="command" class="ollama-command">
      <code>{{ command }}</code>
      <button type="button" class="button" @click="copy">{{ copied ? t.start.copied : t.start.copy }}</button>
    </div>

    <div v-if="models.length" class="option-row">
      <label class="field model">
        <span class="caption">{{ t.start.model }}</span>
        <select v-model="model">
          <option v-for="item in models" :key="item.name" :value="item.name">
            {{ item.name }} — {{ abilities(item) }}
          </option>
        </select>
      </label>
      <label class="think" :class="{ off: !canThink }">
        <input v-model="think" type="checkbox" :disabled="!canThink" />
        <span>{{ t.start.think }}</span>
      </label>
    </div>
    <p v-if="chosen" class="model-facts">
      <span v-if="chatOnly" class="chat-only">{{ t.start.abilities.chatOnly }}</span>
      <span>{{ chosen.size }}</span>
      <span>{{ t.start.context(chosen.context.toLocaleString()) }}</span>
    </p>
  </div>
</template>

<style scoped>
.ollama-options {
  display: grid;
  gap: 8px;
}

.ollama-state {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
}

.ollama-state .button {
  margin-left: auto;
}

.state-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  background: var(--hidden);
}

.ollama-command {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.ollama-command code {
  flex: 1;
  font: var(--text-m) / 1.4 var(--mono);
  user-select: all;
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

.think.off {
  color: var(--hidden);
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
