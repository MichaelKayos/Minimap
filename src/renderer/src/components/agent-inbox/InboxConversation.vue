<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { openQuestions } from '../../../../shared/agent-inbox/questions'
import type { AgentProfile } from '../../../../shared/agent-inbox/model'
import { nameOf, type InboxRow } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import InboxMessageRow from './InboxMessageRow.vue'
import InboxQuestionCard from './InboxQuestionCard.vue'
import InboxReferences from './InboxReferences.vue'

const props = defineProps<{ row: InboxRow; profiles: AgentProfile[]; detailsOpen: boolean }>()
const emit = defineEmits<{ back: []; details: [] }>()
const t = useMessages()
const timeline = useTemplateRef('timeline')
const heading = useTemplateRef('heading')
const byId = computed(() => new Map(props.row.thread.messages.map((message) => [message.id, message])))
const questions = computed(
  () =>
    new Set(props.row.thread.lifecycle === 'open' ? openQuestions(props.row.thread.messages).map(({ id }) => id) : [])
)
const dayFormat = computed(() => new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'medium' }))

function day(timestamp: string): string {
  return dayFormat.value.format(new Date(timestamp))
}

async function followMessages(newId: string, previousId?: string): Promise<void> {
  const box = timeline.value
  const wasAtBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 40
  if (newId === previousId && !wasAtBottom) return
  await nextTick()
  if (timeline.value) timeline.value.scrollTop = timeline.value.scrollHeight
}

watch(
  [() => props.row.thread.id, () => props.row.thread.messages.at(-1)?.id],
  ([id], previous) => void followMessages(id, previous?.[0]),
  { immediate: true }
)

async function focusMessage(id: string): Promise<void> {
  await nextTick()
  const message = Array.from(timeline.value?.querySelectorAll<HTMLElement>('[data-inbox-message]') ?? []).find(
    (element) => element.dataset['inboxMessage'] === id
  )
  message?.scrollIntoView?.({ block: 'center' })
  message?.focus({ preventScroll: true })
}

defineExpose({ focusMessage, focusHeading: () => heading.value?.focus({ preventScroll: true }) })
</script>

<template>
  <section class="conversation" :aria-label="row.thread.title">
    <header class="conversation-bar">
      <div class="bar-content">
        <button class="icon-button back" type="button" :aria-label="t.inbox.back" @click="emit('back')">
          <AppIcon name="back" />
        </button>
        <div class="identity">
          <h2 ref="heading" class="truncate" tabindex="-1"><bdi>{{ row.thread.title }}</bdi></h2>
          <div class="facts">
            <span class="truncate">{{
              row.thread.participants.map((id) => nameOf(id, profiles, t.inbox.owner)).join(' · ')
            }}</span>
            <span class="fact">{{ t.inbox.modes[row.thread.mode] }}</span>
            <span v-if="row.thread.lifecycle === 'archived'" class="fact">{{ t.inbox.states.archived }}</span>
            <InboxReferences class="fact header-refs" :entries="row.thread.references" inline />
          </div>
        </div>
        <div class="actions">
          <button type="button" class="button" :aria-expanded="detailsOpen" @click="emit('details')">
            {{ t.inbox.details }}
          </button>
          <slot name="menu" :thread="row.thread">
            <button type="button" class="icon-button" disabled :aria-label="t.inbox.menu">
              <AppIcon name="more" />
            </button>
          </slot>
        </div>
      </div>
    </header>
    <div ref="timeline" class="timeline">
      <p v-if="row.invalid" class="invalid">{{ t.inbox.states.invalid }}</p>
      <template v-for="(message, index) in row.thread.messages" :key="message.id">
        <div
          v-if="index === 0 || day(message.createdAt) !== day(row.thread.messages[index - 1]!.createdAt)"
          class="day"
        >
          {{ day(message.createdAt) }}
        </div>
        <InboxMessageRow
          :message="message"
          :profiles="profiles"
          :reply="message.replyTo ? byId.get(message.replyTo) : undefined"
        >
          <InboxQuestionCard
            v-if="questions.has(message.id)"
            :message="message"
            :thread="row.thread"
            :profiles="profiles"
          />
          <slot name="message-actions" :message="message" :thread="row.thread" />
        </InboxMessageRow>
      </template>
      <slot name="timeline-end" :thread="row.thread" />
    </div>
    <slot name="footer" :thread="row.thread" />
  </section>
</template>

<style scoped>
.conversation {
  --conv-col: 860px;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.conversation-bar {
  flex: none;
  padding-inline: var(--page-inline);
  background: var(--base);
  border-bottom: 1px solid var(--line);
}

.bar-content {
  display: flex;
  min-height: 61px;
  align-items: center;
  gap: 8px;
}

.bar-content,
.timeline > * {
  max-width: var(--conv-col);
}

.identity {
  flex: 1;
  min-width: 0;
}

.identity h2 {
  margin: 0;
  font-size: var(--text-l);
  font-weight: 650;
}

.facts {
  display: flex;
  align-items: center;
  gap: 0 7px;
  min-width: 0;
  margin-top: 4px;
  color: var(--muted);
  font-size: var(--text-s);
}

.fact {
  display: flex;
  align-items: center;
  flex: none;
  gap: 7px;
}

.fact::before {
  color: var(--hidden);
  content: '·';
}

.actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.actions .button {
  min-height: 29px;
  padding: 4px 8px;
  font-size: var(--text-s);
}

.back {
  display: none;
  margin-inline-start: -8px;
}

.timeline {
  flex: 1;
  min-height: 0;
  padding: 4px var(--page-inline) 16px;
  overflow-y: auto;
}

.day {
  margin: 14px 0 4px;
  color: var(--hidden);
  font-size: var(--text-s);
  font-weight: 600;
  text-align: center;
}

.day + .message {
  border-top: 0;
}

.invalid {
  color: var(--red);
  font-weight: 600;
}

@container inbox (max-width: 760px) {
  .back {
    display: inline-flex;
  }
}

@container inbox (max-width: 560px) {
  .header-refs {
    display: none;
  }
}
</style>
