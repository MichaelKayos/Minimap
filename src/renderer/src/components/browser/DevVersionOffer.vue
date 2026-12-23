<script setup lang="ts">
/**
 * „Neue Version verfügbar“ mit Dev-Browser (agent-driven-interactions/63): die Fassung im Prüftab, „Übernehmen“ und
 * die Rückfrage davor. Die Nutzeransicht lädt erst nach Bestätigung; scheitert die Übernahme, steht der Grund als Wort da.
 */
import { useMessages } from '../../composables/use-i18n'
import { useStudioDevStore } from '../../stores/studio-dev'

const props = defineProps<{ prototypeId: string; version: number }>()
const dev = useStudioDevStore()
const t = useMessages()
</script>

<template>
  <div class="new-version" role="status">
    <template v-if="dev.confirming === props.prototypeId">
      <span class="word">{{ t.studioDev.confirm(props.version) }}</span>
      <button type="button" class="button primary" :disabled="dev.adopting" @click="dev.adopt()">
        {{ t.studioDev.adopt }}
      </button>
      <button type="button" class="button" @click="dev.cancelAdopt()">{{ t.studioDev.cancel }}</button>
    </template>
    <template v-else>
      <span class="word">{{ t.studioDev.candidate(props.version) }}</span>
      <span v-if="dev.adoptProblem" class="word">{{ t.studioDev.adoptReasons[dev.adoptProblem] }}</span>
      <button type="button" class="button" @click="dev.askAdopt(props.prototypeId)">{{ t.studioDev.adopt }}</button>
    </template>
  </div>
</template>

<style scoped>
/* Die Leiste selbst gestaltet die Modusleiste (`.new-version`, Wurzel dieser Komponente); hier nur das Wort (N7). */
.word {
  font-weight: 600;
}
</style>
