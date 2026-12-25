<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { personalApproval, forwardTargets } from '../../../../shared/agent-inbox/questions'
import { referenceKey, type InboxThread } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import InboxQuestionFacts from './InboxQuestionFacts.vue'
import InboxQuestionOptions from './InboxQuestionOptions.vue'
import InboxQuestionActionDialog from './InboxQuestionActionDialog.vue'

import AppIcon from '../ui/AppIcon.vue'
import { useInboxPopover } from '../../composables/use-inbox-popover'
import { useQuestionAction } from '../../composables/use-question-action'
import { useQuestionKeys } from '../../composables/use-question-keys'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import InboxSnooze from './InboxSnooze.vue'
import { useInboxDeferrals } from '../../stores/inbox-deferrals'
const reminders = useInboxDeferrals()
const delivery = useInboxDelivery()
const { id, triggerStyle, panelStyle, move, escape, opened, close } = useInboxPopover('top span-left')
const props = defineProps<{ message: InboxMessage; thread: InboxThread; profiles: AgentProfile[] }>()
const t = useMessages()
const words = computed(() => t.value.inbox.questions)
const attention = useInboxAttentionStore()
const notes = ref('')
const option = ref<number>()
type Dialog = 'forward' | 'dismiss' | 'advice'
const dialog = ref<Dialog>()
const { busy, failed, runEnded, finished, act } = useQuestionAction(
  () => ({ threadId: props.thread.id, messageId: props.message.id }),
  () => {
    dialog.value = undefined
  }
)
const options = computed(() => props.message.question?.options ?? [])
const references = computed(() =>
  [...props.message.references, ...props.thread.references].filter(
    (reference, index, entries) =>
      entries.findIndex((other) => other.kind === reference.kind && referenceKey(other) === referenceKey(reference)) ===
      index
  )
)
const recipients = computed(() => forwardTargets(props.thread, props.message, props.profiles))
const own = computed(() => option.value === options.value.length)
const ready = computed(
  () => !busy.value && (options.value.length && !own.value ? option.value !== undefined : !!notes.value.trim())
)

const isDecision = computed(() => props.message.kind === 'decision_request')
const heading = computed(() => (isDecision.value ? t.value.inbox.kinds.decision : t.value.inbox.kinds.question))
const answerLabel = computed(() => (isDecision.value ? words.value.decide : words.value.answer))
const canDelegate = computed(
  () => recipients.value.length > 0 && !personalApproval(props.message, delivery.snapshot.deliveries)
)
const actionFailed = computed(() => {
  if (!failed.value || dialog.value) return undefined
  return runEnded.value ? words.value.runEnded : t.value.inbox.chatWrites.failed
})

function show(next: Dialog): void {
  close()
  failed.value = false
  dialog.value = next
}

function answer(next: boolean) {
  if (!ready.value) return
  void act({ kind: 'answer', option: own.value ? undefined : option.value, note: notes.value }, next)
}

const priority = computed(() => props.message.question?.priority)
const nextLabel = computed(() => (isDecision.value ? words.value.decideNext : words.value.answerNext))
const noteLabel = computed(() => (own.value ? words.value.own : words.value.note))
const choices = computed(() => (isDecision.value ? options.value : [...options.value, words.value.own]))
const notesField = useTemplateRef('notesField')
useQuestionKeys(useTemplateRef('card'), {
  count: () => (options.value.length ? choices.value.length : 0),
  async choose(index) {
    if (busy.value) return
    option.value = index
    if (!own.value) return
    await nextTick()
    notesField.value?.focus()
  },
  send: () => answer(attention.continueReview)
})
</script>

<template>
  <InboxSnooze
    v-if="reminders.entries[message.id]"
    :thread-id="thread.id"
    :message-id="message.id"
    :until="reminders.entries[message.id]"
  />
  <section v-else-if="!finished" ref="card" class="inbox-question">
    <header class="ask-head">
      <strong>{{ heading }}</strong>
      <span v-if="priority">{{ words.priority[priority] }}</span>
      <span class="status-needs-you status-word status-label">
        <span class="status-dot" aria-hidden="true" />
        {{ t.inbox.states.needs }}
      </span>
    </header>
    <InboxQuestionFacts :question="message.question" :references="references" />
    <InboxQuestionOptions
      v-if="options.length"
      v-model="option"
      :name="'question-' + message.id"
      :choices="choices"
      :disabled="busy"
    />
    <textarea
      ref="notesField"
      v-model="notes"
      rows="2"
      maxlength="8000"
      :aria-label="noteLabel"
      :placeholder="noteLabel"
      :disabled="busy"
    />
    <div class="ask-actions">
      <button
        class="button"
        type="button"
        :class="{ primary: !attention.continueReview }"
        :disabled="!ready"
        @click="answer(false)"
      >
        {{ answerLabel }}
      </button>
      <button
        class="button"
        type="button"
        :class="{ primary: attention.continueReview }"
        :disabled="!ready"
        @click="answer(true)"
      >
        {{ nextLabel }}
      </button>
      <div class="secondary" @keydown.esc="escape">
        <InboxSnooze :thread-id="thread.id" :message-id="message.id" />
        <button
          class="icon-button"
          ref="trigger"
          type="button"
          :aria-label="words.more"
          :disabled="busy"
          :popovertarget="id"
          :style="triggerStyle"
        >
          <AppIcon name="more" />
        </button>
        <div
          ref="panel"
          :id="id"
          popover="auto"
          class="question-menu inbox-action-menu"
          :style="panelStyle"
          @toggle="opened"
          @keydown.up="move"
          @keydown.down="move"
        >
          <button class="button quiet" type="button" :disabled="!canDelegate" @click="show('advice')">
            {{ words.advice }}
          </button>
          <button class="button quiet" type="button" :disabled="!canDelegate" @click="show('forward')">
            {{ words.forward }}
          </button>
          <button class="button quiet" type="button" @click="show('dismiss')">{{ words.dismiss }}</button>
        </div>
      </div>
    </div>
    <p v-if="actionFailed" role="status">{{ actionFailed }}</p>
    <InboxQuestionActionDialog
      v-if="dialog"
      :kind="dialog"
      :question="message"
      :recipients="recipients"
      :profiles="profiles"
      :busy="busy"
      :failed="failed"
      @close="dialog = undefined"
      @send="act($event)"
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
.secondary {
  display: flex;
  align-items: center;
  margin-left: auto;
}
.question-menu {
  border: 1px solid var(--line);
}
.ask-actions > .button {
  font-size: var(--text-m);
  padding: 4px 8px;
}
@container inbox (max-width:560px) {
  .inbox-question {
    margin-top: 8px;
    padding: 10px;
  }
  textarea {
    display: block;
    field-sizing: content;
    min-height: 38px;
    max-height: 18vh;
  }
  .ask-actions {
    margin-top: 8px;
    gap: 4px;
  }
  .ask-actions > .button {
    padding-inline: 6px;
  }
}
</style>
