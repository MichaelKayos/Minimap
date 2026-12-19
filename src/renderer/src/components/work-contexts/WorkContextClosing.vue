<script setup lang="ts">
/**
 * Der Abschlussvorschlag eines Arbeitsstands (M15, Ticket 62; Clickdummy Weg 10): Anlass, offene
 * Aufgaben und Bezüge. Nur „Abschließen“ ändert den Zustand; „Später“ und „Weiterarbeiten“ fragen
 * erst bei einem neuen Anlass wieder.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextEventsStore } from '../../stores/work-context-events'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import type { ClosingDecision, Fact } from '../../../../shared/work-contexts/events'
import type { WorkContext } from '../../../../shared/work-contexts/model'

const props = defineProps<{ context: WorkContext; cause: Fact }>()

const CLOSING_ANSWERS: readonly ClosingDecision[] = ['later', 'continue', 'complete']

const t = useMessages()
const words = computed(() => t.value.workContextEvents)
const store = useWorkContextEventsStore()
const lifecycle = useWorkContextLifecycleStore()

const causeWord = computed(() => {
  const { kind, subject } = props.cause
  const word = kind === 'merge' || kind === 'feature-done' ? words.value.closing.causes[kind] : words.value.kinds[kind]
  return subject ? `${word} · ${subject}` : word
})
const openTasks = computed(
  () => props.context.entries.filter((entry) => entry.section === 'open-tasks' && entry.text.trim()).length
)
const openLinks = computed(() =>
  (lifecycle.links[props.context.id] ?? []).filter((link) => link.kind !== 'file').map((link) => link.ref)
)
</script>

<template>
  <div class="closing" role="group" :aria-label="words.closing.title">
    <p class="control-row line">
      <strong>{{ words.closing.title }}</strong>
      <span role="status">{{ causeWord }}</span>
    </p>
    <p v-if="openTasks || openLinks.length" class="control-row line">
      <span v-if="openTasks">{{ words.closing.openTasks(openTasks) }}</span>
      <span v-if="openLinks.length">{{ words.closing.openLinks }} · {{ openLinks.join(' · ') }}</span>
    </p>
    <div class="control-row">
      <button
        v-for="answer in CLOSING_ANSWERS"
        :key="answer"
        type="button"
        :class="['button', 'small', { primary: answer === 'complete' }]"
        :disabled="store.busy"
        @click="store.answerClosing(context.id, cause.key, answer)"
      >
        {{ words.closing[answer] }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.closing {
  display: grid;
  gap: 6px;
}

.line {
  margin: 0;
}
</style>
