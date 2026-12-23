<script setup lang="ts">
/**
 * Widerspruch gegen Lösung oder Beleg einer Aufgabe in der Auswertung (agent-driven-interactions/32): Gegenstand
 * wählen, Begründung schreiben, Empfänger sehen, erst „Widerspruch senden“ sendet. Es gehen Aufgabe, Fassung,
 * Gegenstand, Beleg und Text, nie Antworten oder Punkte. Gesendete Widersprüche stehen mit Fassung und Zustellung da.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { QuizObjectionTarget } from '../../../../shared/interactions/quiz-objection'
import { useMessages } from '../../composables/use-i18n'
import { titleOf } from '../../sessions/status'
import { useInteractionsStore } from '../../stores/interactions'
import { useSessionsStore } from '../../stores/sessions'

const props = defineProps<{
  item: FrameItem
  taskId: string
  /** Ob die Aufgabe einen Beleg nennt; nur dann lässt er sich anfechten. */
  hasEvidence: boolean
  locked?: boolean | undefined
}>()

const t = useMessages()
const words = computed(() => t.value.interactions.quizPool)
const store = useInteractionsStore()
const sessions = useSessionsStore()

const sent = computed(() => (props.item.quizRun?.objections ?? []).filter((each) => each.taskId === props.taskId))
const targets = computed<QuizObjectionTarget[]>(() => (props.hasEvidence ? ['solution', 'evidence'] : ['solution']))
const writing = ref(false)
const about = ref<QuizObjectionTarget>('solution')
const text = ref('')
const busy = ref(false)
const recipient = computed(() => {
  const session = sessions.sessions?.find((row) => row.id === props.item.sessionId)
  return t.value.interactions.recipient(session && titleOf(session))
})

async function send(): Promise<void> {
  if (busy.value || !/\S/u.test(text.value)) return
  busy.value = true
  const done = await store.quizObjection(props.item, props.taskId, about.value, text.value.trim())
  busy.value = false
  if (done) {
    writing.value = false
    text.value = ''
  }
}
</script>

<template>
  <div class="quiz-objection" :data-objection="taskId">
    <p v-for="(each, index) in sent" :key="index" class="sent" data-test="quiz-objected">
      {{ words.objected(words.objectTargets[each.about], each.quizVersion, t.interactions.delivery[each.delivery]) }}
    </p>
    <button
      v-if="!writing"
      type="button"
      class="button quiet"
      :disabled="locked"
      data-test="quiz-object"
      @click="writing = true"
    >
      {{ words.object }}
    </button>
    <form v-else @submit.prevent="send">
      <fieldset :disabled="locked || busy">
        <legend>{{ words.objectAbout }}</legend>
        <label v-for="each in targets" :key="each">
          <input v-model="about" type="radio" :value="each" :data-test="`quiz-object-${each}`" />
          {{ words.objectTargets[each] }}
        </label>
      </fieldset>
      <label class="text">
        {{ words.objectText }}
        <textarea v-model="text" rows="3" maxlength="2000" :disabled="locked || busy" data-test="quiz-object-text" />
      </label>
      <p class="recipient">{{ recipient }}</p>
      <div class="actions">
        <button type="button" class="button quiet" data-test="quiz-object-cancel" @click="writing = false">
          {{ words.objectCancel }}
        </button>
        <button
          type="submit"
          class="button primary"
          :disabled="locked || busy || !/\S/u.test(text)"
          data-test="quiz-object-send"
        >
          {{ words.objectSend }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.quiz-objection,
form {
  display: grid;
  gap: 6px;
  justify-items: start;
}

form {
  justify-items: stretch;
}

.sent,
.recipient {
  margin: 0;
  color: var(--muted);
}

fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 0;
  padding: 0;
  border: 0;
}

.text {
  display: grid;
  gap: 4px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
