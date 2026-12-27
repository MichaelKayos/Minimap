<script setup lang="ts">
// Entwurf ollama-integration/08: Wörter der Ollama-Session im Kopf des Chats. Erteilte Erlaubnis (G15), Tokens des
// letzten Laufs und „lokal“ statt Kosten (G21), „Nur Chat“ bei Modellen ohne Werkzeuge (G6). Im Clickdummy per
// Teleport in die Eingabefeld (NativeComposer.vue), als ruhige Zeile unter Modell und Kontext.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useOllamaTexts } from './texte'
import { runTokens } from './daten'

const props = defineProps<{ allowed: boolean; chatOnly: boolean }>()
const t = useOllamaTexts()
const target = ref<HTMLElement>()
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(() => {
    const header = document.querySelector<HTMLElement>('.native-chat form')
    if (header) {
      target.value = header
      clearInterval(timer)
    }
  }, 100)
})
onBeforeUnmount(() => clearInterval(timer))

const tokens = computed(() =>
  t.value.facts.tokens(runTokens.prompt.toLocaleString(), runTokens.output.toLocaleString())
)
const words = computed(() =>
  [
    props.chatOnly ? t.value.start.abilities.chatOnly : '',
    props.allowed ? t.value.allowed : '',
    tokens.value,
    t.value.facts.local
  ].filter(Boolean)
)
</script>

<template>
  <Teleport v-if="target" :to="target">
    <p class="ollama-words">
      <span v-for="word in words" :key="word">{{ word }}</span>
    </p>
  </Teleport>
</template>

<style scoped>
.ollama-words {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  margin: 0;
  justify-content: flex-end;
  margin-top: 4px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
