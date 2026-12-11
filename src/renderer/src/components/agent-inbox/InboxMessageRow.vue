<script setup lang="ts">
import { computed } from 'vue'
import type { AgentProfile, InboxMessage } from '../../../../shared/agent-inbox/model'
import { INBOX_OWNER, nameOf, profileOf } from '../../agent-inbox/threads'
import { currentLanguage, currentLocale, useMessages } from '../../composables/use-i18n'
import { renderMessageMarkdown } from '../../preview/markdown'
import MarkdownView from '../preview/MarkdownView.vue'
import InboxReferences from './InboxReferences.vue'

const props = defineProps<{ message: InboxMessage; reply?: InboxMessage | undefined; profiles: AgentProfile[] }>()
const t = useMessages()
const role = computed(() => profileOf(props.message.from, props.profiles)?.description)
const html = computed(() => renderMessageMarkdown(props.message.body, currentLanguage()))

function name(participant: string): string {
  return nameOf(participant, props.profiles, t.value.inbox.owner)
}

function time(timestamp: string): string {
  return new Intl.DateTimeFormat(currentLocale(), { timeStyle: 'short' }).format(new Date(timestamp))
}
</script>

<template>
  <article class="message" :data-inbox-message="message.id" tabindex="-1">
    <header class="message-head">
      <strong class="who">{{ name(message.from) }}</strong>
      <span v-if="role" class="role">{{ role }}</span>
      <span class="kind">{{ t.inbox.kinds[message.kind] }}</span>
      <span class="to">{{
        t.inbox.recipients(message.to.map((id) => (id === INBOX_OWNER ? t.inbox.you : name(id))).join(', '))
      }}</span>
      <time :datetime="message.createdAt">{{ time(message.createdAt) }}</time>
    </header>
    <p v-if="reply" class="reply">
      <span aria-hidden="true">↪</span> {{ t.inbox.reply(name(reply.from), time(reply.createdAt)) }}
    </p>
    <MarkdownView class="message-body" :html="html" />
    <InboxReferences v-if="message.references.length" class="message-references" :entries="message.references" />
    <slot />
  </article>
</template>

<style scoped>
.message {
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

.message-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
}

.who {
  font-weight: 650;
}

.role,
.kind,
.to,
.reply {
  color: var(--muted);
  font-size: var(--text-s);
}

.kind {
  font-weight: 600;
}

.kind::before {
  margin-inline-end: 8px;
  color: var(--hidden);
  font-weight: 400;
  content: '·';
}

time {
  margin-inline-start: auto;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.reply {
  margin: 4px 0;
}

.message-body {
  margin-top: 4px;
  overflow-wrap: anywhere;
}

.message-body :deep(p) {
  margin: 0 0 6px;
}

.message-body :deep(p:last-child) {
  margin-bottom: 0;
}

.message-references {
  margin-top: 8px;
}
</style>
