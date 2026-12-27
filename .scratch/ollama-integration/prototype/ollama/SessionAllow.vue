<script setup lang="ts">
// Entwurf ollama-integration/07: der Knopf „Für diese Session erlauben“ in der Freigabekarte (NativeDecision.vue).
// Im Clickdummy hängt er sich per Teleport in die echte Karte; beim Bau steht er dort zwischen „Ablehnen“ und
// „Einmal erlauben“ und schickt eine eigene Entscheidung. Er bleibt ein normaler Knopf: nur eine Primärfläche (DESIGN.md).
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '@src/renderer/src/app/api'
import { useOllamaTexts } from './texte'
import { sessionId } from './daten'

const emit = defineEmits<{ allowed: [] }>()
const t = useOllamaTexts()
const target = ref<HTMLElement>()
let timer: ReturnType<typeof setInterval> | undefined

/** Die Karte erscheint erst, wenn der Chat geladen hat; sie verschwindet nach der Antwort. */
function find(): void {
  const actions = document.querySelector<HTMLElement>('.native-decision .actions')
  if (actions !== (target.value ?? null)) target.value = actions ?? undefined
}

onMounted(() => {
  find()
  timer = setInterval(find, 150)
})
onBeforeUnmount(() => clearInterval(timer))

async function allow(): Promise<void> {
  emit('allowed')
  await api.native.answer({
    sessionId,
    runId: '2',
    requestId: 'edit-1',
    actionId: 'edit-1',
    subject: 'src/shared/agent-provider.ts',
    decision: 'approve'
  } as Parameters<typeof api.native.answer>[0])
}
</script>

<template>
  <Teleport v-if="target" :to="target">
    <button type="button" class="button session-allow" @click="allow">{{ t.allow }}</button>
  </Teleport>
</template>

<style scoped>
.session-allow {
  order: 1;
}
</style>
