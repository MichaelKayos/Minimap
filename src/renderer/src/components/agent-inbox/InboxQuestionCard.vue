<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AgentProfile, InboxMessage } from '../../../../shared/agent-inbox/model'
import { forwardTargets, type QuestionAction } from '../../../../shared/agent-inbox/questions'
import { referenceKey, type InboxThread } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import InboxReferences from './InboxReferences.vue'
import InboxQuestionActionDialog from './InboxQuestionActionDialog.vue'

const props = defineProps<{ message: InboxMessage; thread: InboxThread; profiles: AgentProfile[] }>()
const t = useMessages()
const words = computed(() => t.value.inbox.questions)
const attention = useInboxAttentionStore()
const notes = ref('')
const option = ref<number>()
const dialog = ref<'forward' | 'dismiss'>()
const busy = ref(false)
const failed = ref(false)
const finished = ref(false)
const options = computed(() => props.message.question?.options ?? [])
const references = computed(() =>
  [...props.message.references, ...props.thread.references].filter(
    (reference, index, entries) =>
      entries.findIndex((other) => other.kind === reference.kind && referenceKey(other) === referenceKey(reference)) ===
      index
  )
)
const recipients = computed(() => forwardTargets(props.thread, props.message, props.profiles))
const ready = computed(() => !busy.value && (options.value.length ? option.value !== undefined : !!notes.value.trim()))

const description = computed(() =>
  [
    { label: words.value.reason, text: props.message.question?.reason },
    { label: words.value.impact, text: props.message.question?.impact }
  ].filter(({ text }) => Boolean(text))
)
const detailsVisible = computed(() => Boolean(description.value.length || references.value.length))
const isDecision = computed(() => props.message.kind === 'decision_request')
const heading = computed(() => (isDecision.value ? t.value.inbox.kinds.decision : t.value.inbox.kinds.question))
const answerLabel = computed(() => (isDecision.value ? words.value.decide : words.value.answer))
const forwardDisabled = computed(() => busy.value || !recipients.value.length)
const actionFailed = computed(() => failed.value && !dialog.value)

function show(next: 'forward' | 'dismiss'): void {
  failed.value = false
  dialog.value = next
}

async function act(action: QuestionAction['action']): Promise<void> {
  if (busy.value || finished.value) return
  busy.value = true
  failed.value = false
  const result = await attention.act({ threadId: props.thread.id, messageId: props.message.id, action })
  failed.value = 'reason' in result
  if (!failed.value) {
    dialog.value = undefined
    finished.value = true
  }
  busy.value = false
}
</script>

<template>
  <section v-if="!finished" class="inbox-question">
    <header class="ask-head">
      <strong>{{ heading }}</strong>
      <span class="status-needs-you status-word">{{ t.inbox.states.needs }}</span>
    </header>
    <dl v-if="detailsVisible">
      <template v-for="fact in description" :key="fact.label">
        <dt>{{ fact.label }}</dt>
        <dd>{{ fact.text }}</dd>
      </template>
      <template v-if="references.length"
        ><dt>{{ words.references }}</dt>
        <dd><InboxReferences :entries="references" /></dd>
      </template>
    </dl>
    <fieldset v-if="options.length" :aria-label="words.options" class="options">
      <label v-for="(label, index) in options" :key="index">
        <input v-model="option" type="radio" :name="'question-' + message.id" :value="index" :disabled="busy" />
        <span>{{ label }}</span>
      </label>
    </fieldset>
    <textarea
      v-model="notes"
      rows="2"
      maxlength="8000"
      :aria-label="words.note"
      :placeholder="words.note"
      :disabled="busy"
    />
    <div class="ask-actions">
      <button type="button" class="button" :disabled="!ready" @click="act({ kind: 'answer', option, note: notes })">
        {{ answerLabel }}
      </button>
      <button type="button" class="button" :disabled="forwardDisabled" @click="show('forward')">
        {{ words.forward }}
      </button>
      <button type="button" class="button quiet" :disabled="busy" @click="show('dismiss')">{{ words.dismiss }}</button>
    </div>
    <p v-if="actionFailed" role="status">{{ t.inbox.chatWrites.failed }}</p>
    <InboxQuestionActionDialog
      v-if="dialog"
      :kind="dialog"
      :question="message"
      :recipients="recipients"
      :profiles="profiles"
      :busy="busy"
      :failed="failed"
      @close="dialog = undefined"
      @send="act"
    />
  </section>
</template>

<style scoped>
.inbox-question {
  margin-top: 10px;
  padding: 12px 14px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line-strong);
  border-radius: var(--radius-l);
}
.ask-head,
.ask-actions {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}
.ask-head {
  justify-content: space-between;
}
dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 14px;
  margin: 10px 0;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.options {
  display: grid;
  gap: 6px;
  padding: 0;
  margin: 10px 0;
  border: 0;
}
.options label {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 8px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
textarea {
  width: 100%;
  margin-top: 8px;
  resize: vertical;
}
.ask-actions {
  margin-top: 10px;
}
p {
  margin: 8px 0 0;
}
</style>
