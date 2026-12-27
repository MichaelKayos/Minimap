<script setup lang="ts">
/**
 * Worauf eine Session wartet, in die Minimap nicht schreibt (remote-control/06): die offenen Fragen mit ihren
 * Antworten, sonst nur der Grund. Alles als Text, denn es kommt aus dem Transkript. Ohne Store und ohne `api`: Auch
 * die Handyseite zeigt diese Karte.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { WaitingRequest } from '../../sessions/reading'

const props = defineProps<{ request: WaitingRequest }>()

const t = useMessages()
const heading = computed(() => {
  const { questions, reason } = props.request
  return questions.length ? t.value.files.reading.questions(questions.length) : reason
})
</script>

<template>
  <section class="waiting">
    <h2>{{ heading }}</h2>
    <template v-for="(item, index) in request.questions" :key="index">
      <p class="question">{{ item.question }}</p>
      <ul v-if="item.options.length">
        <li v-for="(option, at) in item.options" :key="at">
          {{ option.label }}
          <span v-if="option.description" class="description">{{ option.description }}</span>
        </li>
      </ul>
    </template>
    <p v-if="request.answerable" class="there">{{ t.files.reading.answerThere }}</p>
  </section>
</template>

<style scoped>
.waiting {
  flex: none;
  max-width: 640px;
  margin-top: 16px;
  margin-left: var(--reading-gutter);
  padding: 14px;
  overflow-wrap: anywhere;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-l);
}

h2 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 650;
}

/* Der Grund steht sonst mitten im Satz und beginnt klein. */
h2::first-letter {
  text-transform: uppercase;
}

.question {
  margin: 4px 0 0;
  white-space: pre-wrap;
}

ul + .question {
  margin-top: 14px;
}

ul {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  flex-direction: column;
  justify-content: center;
  box-sizing: border-box;
  min-height: 41px;
  padding: 6px 0;
  border-top: 1px solid var(--amber-line);
}

.description {
  color: var(--muted);
  font-size: var(--text-s);
}

.there {
  margin: 10px 0 0;
  font-weight: 600;
}

/* Schmal steht der Name über der Nachricht (`ReadingRow`): Dann beginnt auch die Karte am Rand. */
@container (max-width: 560px) {
  .waiting {
    margin-left: 0;
  }
}
</style>
