<script setup lang="ts">
/**
 * Eine Frage der Fragerunde (agent-driven-interactions/15): Frage und Hinweis des Agenten, „Erneut prüfen“ mit
 * Grund als Wort, die Optionen mit Folge und Empfehlung (keine Vorauswahl), die Begründung zum Aufklappen, eine
 * eigene Antwort als Text zur Klärung, ein Kommentar zu genau dieser Frage und die Rückfrage an die Session. Die
 * Rückfrage nennt vor dem Senden Empfänger und Umfang; alles andere bleibt lokal. Den Schritt sucht `GrillingQuestion`.
 */
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { OWN_ANSWER_MAX } from '../../../../shared/contract/interactions'
import type { GrillingOp } from '../../../../shared/interactions/quick/grilling-round'
import type { GrillingStep } from '../../../../shared/interactions/quick/grilling-steps'
import { useMessages } from '../../composables/use-i18n'
import { entryIn, type RoundView } from '../../interactions/grilling-view'
import ChoiceField from './ChoiceField.vue'

const props = defineProps<{
  view: RoundView
  step: GrillingStep
  stepId: string
  recipient: string
  disabled?: boolean
  research: (stepId: string) => Promise<boolean>
}>()
const emit = defineEmits<{ op: [op: GrillingOp] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.grilling)
const entry = computed(() => entryIn(props.view, props.stepId))
const stale = computed(() => props.view.round.stale[props.stepId])
const field = useTemplateRef<HTMLTextAreaElement>('field')

/** Was gerade geschrieben wird: die eigene Antwort oder der Kommentar; nie beides zugleich. */
const editing = ref<'own' | 'comment'>()
const text = ref('')
const asking = ref(false)
const asked = ref(false)
/** Der Kommentar, solange er nicht gerade bearbeitet wird. */
const shownComment = computed(() => (editing.value === 'comment' ? undefined : entry.value.comment))
const fieldLabel = computed(() =>
  editing.value === 'own' ? words.value.own : words.value.commentOf(props.step.question)
)
const applyLabel = computed(() => (editing.value === 'own' ? words.value.apply : words.value.done))
const ownLabel = computed(() => (entry.value.text ? words.value.ownEdit : words.value.own))

async function edit(kind: 'own' | 'comment'): Promise<void> {
  editing.value = kind
  text.value = (kind === 'own' ? entry.value.text : entry.value.comment) ?? ''
  await nextTick()
  field.value?.focus()
}

function apply(): void {
  const value = text.value.trim()
  if (editing.value === 'comment') emit('op', { op: 'comment', stepId: props.stepId, text: value })
  else if (value) emit('op', { op: 'own', stepId: props.stepId, text: value })
  editing.value = undefined
}

async function sendResearch(): Promise<void> {
  if (await props.research(props.stepId)) {
    asking.value = false
    asked.value = true
  }
}
</script>

<template>
  <section class="question" :data-test="`grilling-step-${stepId}`">
    <p v-if="step.detail" class="detail" dir="auto">{{ step.detail }}</p>
    <p v-if="stale" class="stale" data-test="grilling-stale">{{ words.states.stale }} · {{ words.stale[stale] }}</p>
    <ChoiceField
      :legend="step.question"
      :options="step.options"
      :value="entry.option"
      :recommended-id="step.recommendedId"
      :optional="step.optional"
      :disabled="disabled"
      @pick="(optionId) => emit('op', { op: 'choose', stepId, optionId })"
    />
    <p v-if="entry.text" class="own" dir="auto" data-test="grilling-own">{{ words.ownValue(entry.text) }}</p>
    <details v-if="step.why" class="why">
      <summary>{{ words.why }}</summary>
      <p dir="auto">{{ step.why }}</p>
    </details>
    <p v-if="shownComment" class="comment" dir="auto" data-test="grilling-comment">
      {{ words.commentValue(shownComment) }}
    </p>
    <div v-if="editing" class="editor">
      <textarea
        ref="field"
        v-model="text"
        :aria-label="fieldLabel"
        :maxlength="OWN_ANSWER_MAX"
        rows="3"
        dir="auto"
        :data-test="`grilling-${editing}-field`"
        @keydown.esc.stop="editing = undefined"
      />
      <div class="row">
        <button type="button" class="button quiet" @click="editing = undefined">{{ words.cancel }}</button>
        <button type="button" class="button" :data-test="`grilling-${editing}-apply`" @click="apply">
          {{ applyLabel }}
        </button>
      </div>
    </div>
    <div v-else-if="asking" class="ask" role="group" :aria-label="words.research" data-test="grilling-research-confirm">
      <span>{{ recipient }}</span>
      <span>{{ words.researchScope }}</span>
      <span class="asked-question" dir="auto">{{ step.question }}</span>
      <div class="row">
        <button type="button" class="button quiet" @click="asking = false">{{ words.cancel }}</button>
        <button
          type="button"
          class="button"
          :disabled="disabled"
          data-test="grilling-research-send"
          @click="sendResearch"
        >
          {{ words.researchSend }}
        </button>
      </div>
    </div>
    <div v-else class="row tools">
      <button
        type="button"
        class="button quiet"
        :disabled="disabled"
        data-test="grilling-comment"
        @click="edit('comment')"
      >
        {{ words.comment }}
      </button>
      <button type="button" class="button quiet" :disabled="disabled" data-test="grilling-own" @click="edit('own')">
        {{ ownLabel }}
      </button>
      <button
        type="button"
        class="button quiet"
        :disabled="disabled"
        data-test="grilling-research"
        @click="asking = true"
      >
        {{ words.research }}
      </button>
      <span v-if="asked" class="asked" role="status">{{ words.researchSent }}</span>
    </div>
  </section>
</template>

<style scoped>
.question {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.detail,
.own,
.comment,
.why p {
  margin: 0;
  overflow-wrap: anywhere;
}

.detail,
.comment,
.asked {
  color: var(--muted);
  font-size: var(--text-s);
}

.stale {
  margin: 0;
  color: var(--amber);
  font-size: var(--text-s);
}

.why summary {
  cursor: pointer;
  color: var(--muted);
  font-size: var(--text-s);
}

.editor,
.ask {
  display: grid;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.asked-question {
  overflow-wrap: anywhere;
}

.editor textarea {
  width: 100%;
  min-width: 0;
  resize: vertical;
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.tools {
  justify-content: flex-start;
}
</style>
