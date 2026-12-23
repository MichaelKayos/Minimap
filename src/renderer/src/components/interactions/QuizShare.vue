<script setup lang="ts">
/**
 * Einen abgegebenen Versuch teilen (agent-driven-interactions/29): Umfang wählen (nur Punktestand oder ausgewählte
 * Antworten), dann zeigt der Rahmen die Felder, die der Hauptprozess senden würde, und die Session, die sie bekommt.
 * Erst „Teilen“ sendet `quiz_result`; „Abbrechen“ sendet nichts. Ein geteilter Versuch zeigt Umfang und Zustellung
 * und lässt sich nicht noch einmal teilen.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { QuizFrame } from '../../../../shared/interactions/quick/quiz'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import type { QuizShareChoice, QuizShareScope } from '../../../../shared/interactions/quiz-share'
import { useMessages } from '../../composables/use-i18n'
import { shareFieldsOf } from '../../interactions/quiz-share-view'
import { titleOf } from '../../sessions/status'
import { useInteractionsStore, type QuizSharePreview } from '../../stores/interactions'
import { useSessionsStore } from '../../stores/sessions'
import QuizShareFields from './QuizShareFields.vue'

const props = defineProps<{
  item: FrameItem
  frame: QuizFrame
  result: NonNullable<QuizRunView['result']>
  locked?: boolean | undefined
}>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const store = useInteractionsStore()
const sessions = useSessionsStore()

const shared = computed(() => props.item.quizShared?.find((each) => each.attemptId === props.result.attemptId))
const sharedText = computed(
  () =>
    shared.value &&
    words.value.shared(
      words.value.shareScopes[shared.value.scope],
      t.value.interactions.delivery[shared.value.delivery]
    )
)

const choosing = ref(false)
const scope = ref<QuizShareScope>('aggregate')
const picked = ref<string[]>([])
/** Flach gehalten: Die Vorschau geht unverändert als bestätigte Nutzlast zurück an den Hauptprozess. */
const preview = shallowRef<QuizSharePreview>()
const busy = ref(false)
/** Gesperrt oder mitten im Teilen: Umfang und Auswahl stehen still. */
const frozen = computed(() => props.locked || busy.value)
const unconfirmable = computed(() => frozen.value || !preview.value)

/** Aufgaben mit Antwort; nur sie lassen sich teilen. */
const answered = computed(() =>
  props.result.tasks
    .filter((task) => task.answer !== undefined)
    .map((task) => ({
      id: task.taskId,
      question: props.frame.tasks.find((each) => each.id === task.taskId)?.question ?? task.taskId
    }))
)
const choice = computed<QuizShareChoice>(() =>
  scope.value === 'aggregate' ? { scope: 'aggregate' } : { scope: 'selected', taskIds: [...picked.value] }
)
const fields = computed(() => preview.value && shareFieldsOf(preview.value.payload, props.frame))
const recipient = computed(() => {
  const session = sessions.sessions?.find((row) => row.id === preview.value?.sessionId)
  return t.value.interactions.recipient(session && titleOf(session))
})

/** Jede Änderung des Umfangs fragt die Vorschau neu; eine ältere Antwort überschreibt keine neuere. */
let asked = 0
async function refresh(): Promise<void> {
  const call = ++asked
  preview.value = undefined
  if (choice.value.scope === 'selected' && choice.value.taskIds.length === 0) return
  const shown = await store.quizSharePreview(props.item, props.result.attemptId, choice.value)
  if (call === asked && !('reason' in shown)) preview.value = shown
}
watch(choice, () => void (choosing.value && refresh()), { deep: true })

function start(): void {
  choosing.value = true
  void refresh()
}

function cancel(): void {
  choosing.value = false
  preview.value = undefined
  asked++
}

async function confirm(): Promise<void> {
  if (!preview.value || busy.value) return
  busy.value = true
  const done = await store.quizShare(props.item, props.result.attemptId, choice.value, preview.value)
  busy.value = false
  if (done) cancel()
  else void refresh()
}
</script>

<template>
  <section class="quiz-share" data-test="quiz-share">
    <p v-if="sharedText" class="shared" data-test="quiz-shared">{{ sharedText }}</p>
    <button
      v-else-if="!choosing"
      type="button"
      class="button quiet"
      :disabled="locked"
      data-test="quiz-share-start"
      @click="start"
    >
      {{ words.share }}
    </button>
    <template v-else>
      <fieldset :disabled="frozen">
        <legend>{{ words.shareScope }}</legend>
        <label v-for="each in ['aggregate', 'selected'] as const" :key="each">
          <input v-model="scope" type="radio" :value="each" :data-test="`quiz-share-${each}`" />
          {{ words.shareScopes[each] }}
        </label>
        <div v-if="scope === 'selected'" class="tasks">
          <label v-for="task in answered" :key="task.id">
            <input v-model="picked" type="checkbox" :value="task.id" :data-test="`quiz-share-task-${task.id}`" />
            <span dir="auto">{{ task.question }}</span>
          </label>
        </div>
      </fieldset>
      <QuizShareFields v-if="fields" :recipient="recipient" :fields="fields" />
      <div class="actions">
        <button type="button" class="button quiet" data-test="quiz-share-cancel" @click="cancel">
          {{ words.shareCancel }}
        </button>
        <button
          type="button"
          class="button primary"
          :disabled="unconfirmable"
          data-test="quiz-share-confirm"
          @click="confirm"
        >
          {{ words.shareConfirm }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.quiz-share {
  display: grid;
  gap: 8px;
}

.shared {
  margin: 0;
  color: var(--muted);
}

fieldset {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  border: 0;
}

.tasks {
  display: grid;
  gap: 4px;
  padding-inline-start: 20px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
