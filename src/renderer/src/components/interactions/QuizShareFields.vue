<script setup lang="ts">
/**
 * Die Vorschau beim Teilen eines Versuchs (agent-driven-interactions/29), aus `QuizShare` gelöst: die Session, die
 * die Felder bekommt, und jedes Feld, das der Hauptprozess senden würde, mit seiner Frage.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ShareField } from '../../interactions/quiz-share-view'

defineProps<{ recipient: string; fields: readonly ShareField[] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
</script>

<template>
  <div class="preview" data-test="quiz-share-preview">
    <p class="recipient">{{ recipient }}</p>
    <p class="label">{{ words.shareFields }}</p>
    <dl>
      <template v-for="field in fields" :key="field.name">
        <dt>
          <code>{{ field.name }}</code>
          <span v-if="field.question" dir="auto"> · {{ field.question }}</span>
        </dt>
        <dd dir="auto">{{ field.value }}</dd>
      </template>
    </dl>
  </div>
</template>

<style scoped>
.recipient,
.label {
  margin: 0;
  color: var(--muted);
}

dl {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
}

dt,
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
