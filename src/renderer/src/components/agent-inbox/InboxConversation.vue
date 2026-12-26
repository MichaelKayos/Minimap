<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useInboxDeferrals } from '../../stores/inbox-deferrals'
import { useInboxTimeline } from '../../composables/use-inbox-timeline'
import { useInboxViewStore } from '../../stores/inbox-view'
import { openQuestions } from '../../../../shared/agent-inbox/questions'
import { sameByline, timelineGroups } from '../../agent-inbox/timeline'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { isOpenDelivery } from '../../../../shared/agent-inbox/delivery-actions'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { nameOf, type InboxRow } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import InboxMessageRow from './InboxMessageRow.vue'
import InboxTimelineActions from './InboxTimelineActions.vue'
import InboxReferences from './InboxReferences.vue'

const props = defineProps<{ row: InboxRow; profiles: AgentProfile[]; detailsOpen: boolean }>()
const emit = defineEmits<{ back: []; details: []; reply: [message: InboxMessage, forward: boolean] }>()
const t = useMessages()
const timeline = useTemplateRef('timeline')
const heading = useTemplateRef('heading')
const byId = computed(() => new Map(props.row.thread.messages.map((message) => [message.id, message])))
const reminders = useInboxDeferrals()
const questions = computed(
  () =>
    new Set(props.row.thread.lifecycle === 'open' ? openQuestions(props.row.thread.messages).map(({ id }) => id) : [])
)
const dayFormat = computed(() => new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'medium' }))

function day(timestamp: string): string {
  return dayFormat.value.format(new Date(timestamp))
}

const memory = useInboxViewStore()
const delivery = useInboxDelivery()
const groups = computed(() => {
  const blocked = new Set(
    (delivery.byThread.get(props.row.thread.id) ?? []).filter(isOpenDelivery).map((row) => row.messageId)
  )
  const messages = props.row.thread.messages
  if (memory.preferences.search) for (const m of messages) blocked.add(m.id)
  const previous = new Map(messages.map((m, i) => [m.id, messages[i - 1]]))
  const clock = new Intl.DateTimeFormat(currentLocale(), { timeStyle: 'short' })
  return timelineGroups(messages, blocked).map((group) => {
    const last = group.messages.at(-1)!
    return {
      ...group,
      tag: group.folded ? 'details' : 'div',
      authors: group.folded
        ? [...new Set(group.messages.map((m) => nameOf(m.from, props.profiles, t.value.inbox.owner)))].join(', ')
        : '',
      time: group.folded ? clock.format(new Date(last.createdAt)) : '',
      rows: group.messages.map((message) => {
        const prior = previous.get(message.id)
        const showDay = !prior || day(prior.createdAt) !== day(message.createdAt)
        return { message, showDay, continued: !showDay && sameByline(prior, message) }
      })
    }
  })
})
function referencesInCard(id: string) {
  return questions.value.has(id) && !reminders.entries[id]
}
function replyOf(message: InboxMessage) {
  return message.replyTo ? byId.value.get(message.replyTo) : undefined
}
function reply(message: InboxMessage, forward: boolean) {
  emit('reply', message, forward)
}
const { end, scroll, focusMessage, firstNew, arrivals } = useInboxTimeline(timeline, () => props.row)
defineExpose({ end, focusMessage, focusHeading: () => heading.value?.focus({ preventScroll: true }) })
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
          <slot name="menu" :thread="row.thread" />
        </div>
      </div>
    </header>
    <div ref="timeline" class="timeline" @scroll="scroll">
      <p v-if="row.invalid" class="invalid">{{ t.inbox.states.invalid }}</p>
      <component :is="group.tag" v-for="group in groups" :key="group.key" class="message-group">
        <summary v-if="group.folded">
          {{ t.inbox.chatWrites.group(group.rows.length) }} · {{ group.authors }} · {{ group.time }}
        </summary>
        <template v-for="{ message, showDay, continued } in group.rows" :key="message.id">
          <div v-if="showDay" class="day">
            {{ day(message.createdAt) }}
          </div>
          <div v-if="message.id === firstNew" class="unread-divider">{{ t.inbox.filters.unread }}</div>
          <InboxMessageRow
            :message="message"
            :continued="continued"
            :references-in-card="referencesInCard(message.id)"
            :writable="row.thread.lifecycle === 'open'"
            @jump="focusMessage"
            @respond="reply"
            :profiles="profiles"
            :reply="replyOf(message)"
          >
            <InboxTimelineActions
              :question="questions.has(message.id)"
              :thread="row.thread"
              :profiles="profiles"
              :message="message"
            />
            <slot name="message-actions" :message="message" :thread="row.thread" />
          </InboxMessageRow> </template
      ></component>
      <slot name="timeline-end" :thread="row.thread" />
    </div>
    <button v-if="arrivals.length" class="button go-new" @click="focusMessage(arrivals[0]!.id)">
      {{ t.inbox.view.arrived(arrivals.length) }}
    </button>
    <slot name="footer" :thread="row.thread" />
  </section>
</template>

<style scoped>
.conversation {
  --conv-col: 800px;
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

@container inbox (max-width: 799px) {
  .back {
    display: inline-flex;
  }
}

@container inbox (max-width: 560px) {
  .timeline {
    padding-inline: 12px;
    scroll-padding-block: 10px;
  }

  .header-refs {
    display: none;
  }
}
.go-new {
  align-self: center;
  flex: none;
  margin: 4px auto;
}
.unread-divider {
  font-size: var(--text-s);
  text-align: center;
  color: var(--muted);
  padding-block: 6px;
  border-bottom: 1px solid var(--line);
}
.message-group {
  max-width: var(--conv-col);
  margin-inline: auto;
}
.message-group > summary {
  cursor: pointer;
  color: var(--muted);
  padding-block: 12px;
  border-top: 1px solid var(--line);
  font-size: var(--text-m);
}
</style>
