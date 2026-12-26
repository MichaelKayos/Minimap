<script setup lang="ts">
/** Eine Frage mit Antworten zur Wahl. Die eigene Antwort oder eine Ergänzung steht im Eingabefeld am unteren Rand. */
import { useId } from 'vue'
import type { Question } from './ideen'
import { texte } from './texte'

defineProps<{ question: Pick<Question, 'subject' | 'choices'> & { recommended?: string }; heading: string }>()
const choice = defineModel<string>({ required: true })
const id = useId()
</script>

<template>
  <section class="question" tabindex="-1" :aria-labelledby="id">
    <p class="kind">{{ heading }}</p>
    <h2 :id="id">{{ question.subject }}</h2>
    <div role="radiogroup" :aria-labelledby="id">
      <label v-for="item in question.choices" :key="item"
        ><input v-model="choice" type="radio" :name="id" :value="item" /><span
          >{{ item }}<small v-if="item === question.recommended">{{ texte.idea.recommended }}</small></span
        ></label
      >
    </div>
  </section>
</template>

<style scoped>
.question {
  margin-top: 16px;
  padding: 12px 14px 4px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-l);
}

.question:focus-visible {
  outline: 0;
}

.kind {
  margin: 0;
  color: var(--amber);
  font-size: var(--text-m);
  font-weight: 650;
}

.question h2 {
  margin: 2px 0 8px;
  font-size: var(--text-l);
  text-wrap: pretty;
}

label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 6px 0;
  overflow-wrap: anywhere;
  border-top: 1px solid var(--amber-line);
}

small {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
