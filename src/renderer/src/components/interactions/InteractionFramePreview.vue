<script setup lang="ts">
/**
 * Die Vorschau im Fuß des App-Rahmens (agent-driven-interactions/04, bedienung.md): Adressat und Antwort mit dem
 * Grund, warum eine Aktion nicht ankam; darunter die Folgeaktion, die der Gast vorschlägt, mit „Bestätigen“.
 * Ein Bericht, der nur informiert (Ticket 50), hat keine Antwort und darum keine Vorschau.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { problemWordOf, type SendProblem } from '../../interactions/frame-words'

const props = defineProps<{
  answered: boolean
  recipient: string
  preview: { test: string; text: string }
  problem: SendProblem | undefined
  request: string | undefined
  locked: boolean
}>()
defineEmits<{ confirm: [event: Event] }>()

const t = useMessages()
const problemWord = computed(() => props.problem && problemWordOf(props.problem, t.value.interactions))
</script>

<template>
  <div v-if="answered" class="preview" :aria-label="t.interactions.preview" role="group">
    <span class="preview-label" data-test="recipient">{{ recipient }}</span>
    <span class="preview-value" :data-test="preview.test">{{ preview.text }}</span>
    <span v-if="problem" class="problem" role="alert">{{ problemWord }}</span>
  </div>
  <div v-if="request" class="preview" :aria-label="t.interactions.request" role="group">
    <span class="preview-label">{{ t.interactions.request }}</span>
    <span class="preview-value" data-test="request">{{ request }}</span>
    <button type="button" class="button" :disabled="locked" data-test="confirm" @click="$emit('confirm', $event)">
      {{ t.interactions.confirm }}
    </button>
  </div>
</template>

<style scoped>
.preview {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  min-width: 0;
}

.preview-label {
  color: var(--muted);
}

.preview-value {
  overflow-wrap: anywhere;
}

/* Die eigene Antwort steht beim Schreiben ganz im Feld darunter; die Vorschau nimmt höchstens zwei Zeilen. */
.preview-value[data-test='own'] {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.problem {
  color: var(--red);
}
</style>
