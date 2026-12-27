<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { INBOX_OWNER, nameOf, profileOf } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import InboxMessageBody from './InboxMessageBody.vue'
import { useSessionsStore } from '../../stores/sessions'
import { api } from '../../app/api'
import { useOpenFile } from '../../composables/use-open-file'
import { useInboxReferences } from '../../composables/use-inbox-references'
import { useInboxPopover } from '../../composables/use-inbox-popover'
import { relativePath } from '../../../../shared/workflow/paths'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import InboxAgentMark from './InboxAgentMark.vue'
import AppIcon from '../ui/AppIcon.vue'
import InboxReferences from './InboxReferences.vue'

const props = defineProps<{
  message: InboxMessage
  reply?: InboxMessage | undefined
  profiles: AgentProfile[]
  referencesInCard?: boolean
  continued?: boolean
  writable?: boolean
}>()
const t = useMessages()
const emit = defineEmits<{ respond: [message: InboxMessage, forward: boolean]; jump: [id: string] }>()
const words = computed(() => t.value.inbox.chatWrites)
const openFile = useOpenFile()
const references = useInboxReferences()
const delivery = useInboxDelivery()
const { id, triggerStyle, panelStyle, trigger, close, escape, move, opened } = useInboxPopover('bottom span-left')
const element = useTemplateRef('element')
const failed = ref(false)
const source = computed(() => '.minimap/chats/' + props.message.threadId + '/' + props.message.id + '.md')
const sender = computed(() => profileOf(props.message.from, props.profiles))
// Die Karte einer Entscheidung nennt ihre Priorität selbst.
const priority = computed(() => (props.message.priority === 'normal' ? undefined : props.message.priority))
const canRespond = computed(() => props.writable && !['decision_request', 'question'].includes(props.message.kind))
function answer(forward = false) {
  close()
  emit('respond', props.message, forward)
}
function copiedText(kind: 'text' | 'markdown' | 'link') {
  if (kind === 'link') return source.value
  if (kind === 'markdown') return props.message.body
  const nodes = element.value?.querySelectorAll('.message-body') ?? []
  return Array.from(nodes, (node) => node.textContent?.trimEnd()).join('\n\n') || props.message.body
}
async function copy(kind: 'text' | 'markdown' | 'link') {
  close()
  const result = await api.clipboard.writeText(copiedText(kind)).catch(() => ({ ok: false }))
  failed.value = !result.ok
}
function showMenu(event: MouseEvent) {
  if (
    !(event.target instanceof Element) ||
    event.target.closest('button,input,textarea,select,a') ||
    window.getSelection()?.toString()
  )
    return
  event.preventDefault()
  trigger.value?.click()
}
function showDelivery() {
  close()
  element.value?.querySelector<HTMLButtonElement>('.delivery-button')?.click()
}
function follow(event: MouseEvent) {
  if (!(event.target instanceof Element)) return
  const link = event.target.closest('a:not([href])')
  if (!link) return
  event.preventDefault()
  event.stopPropagation()
  const target = link.getAttribute('title') ?? ''
  const ref = props.message.references.find((r) => (r.kind === 'epic' ? target === 'epic:' + r.id : r.path === target))
  if (ref) {
    references.open(ref)
    return
  }
  const path = relativePath(target)
  if (!path) {
    failed.value = true
    return
  }
  const prefix = '.minimap/chats/' + props.message.threadId + '/'
  if (path.startsWith(prefix) && path.endsWith('.md')) {
    emit('jump', path.slice(prefix.length, -3))
    return
  }
  void openFile(path)
}
const sessions = useSessionsStore()
const linked = computed(() => sessions.sessions?.find(({ id }) => id === props.message.sessionId))
const links = computed(() => (props.referencesInCard ? [] : props.message.references))
const hasLinks = computed(() => Boolean(links.value.length || linked.value))
const canReply = computed(() => canRespond.value && props.message.from !== INBOX_OWNER)
const role = computed(() => sender.value?.description)
const recipients = computed(() =>
  t.value.inbox.recipients(props.message.to.map((id) => (id === INBOX_OWNER ? t.value.inbox.you : name(id))).join(', '))
)
const unavailable = computed(() => failed.value || (props.message.replyTo && !props.reply))

function name(participant: string): string {
  return nameOf(participant, props.profiles, t.value.inbox.owner)
}

function time(timestamp: string): string {
  return new Intl.DateTimeFormat(currentLocale(), { timeStyle: 'short' }).format(new Date(timestamp))
}
</script>

<template>
  <article
    ref="element"
    class="message"
    :class="{ continued }"
    @contextmenu="showMenu"
    @keydown.esc="escape"
    :data-inbox-message="message.id"
    tabindex="-1"
  >
    <header class="message-head message-byline">
      <template v-if="!continued"
        ><strong class="who"
          ><InboxAgentMark v-if="sender" :id="sender.id" :mailbox="sender.provider === 'mailbox'" />{{
            name(message.from)
          }}</strong
        >
        <span v-if="role" class="role">{{ role }}</span><span class="kind">{{ t.inbox.kinds[message.kind] }}</span
        ><span class="to">{{ recipients }}</span></template
      >
      <span v-if="priority" class="kind">{{ t.inbox.questions.priority[priority] }}</span>
      <time :datetime="message.createdAt">{{ time(message.createdAt) }}</time>
      <button v-if="canReply" class="button quiet quick small" type="button" @click="emit('respond', message, false)">
        {{ words.reply }}
      </button>
      <button
        ref="trigger"
        class="icon-button"
        type="button"
        :popovertarget="id"
        :aria-label="words.moreActions"
        :style="triggerStyle"
      >
        <AppIcon name="more" />
      </button>
      <div
        :id="id"
        ref="panel"
        class="actions inbox-action-menu"
        :style="panelStyle"
        popover="auto"
        @toggle="opened"
        @keydown.down="move"
        @keydown.up="move"
      >
        <button v-if="canReply" class="button quiet" @click="answer()">
          {{ words.reply }}
        </button>
        <button v-if="canRespond" class="button quiet" @click="answer(true)">{{ words.forward }}</button>
        <button class="button quiet" @click="copy('text')">{{ words.copyText }}</button>
        <button class="button quiet" @click="copy('markdown')">{{ words.copyMarkdown }}</button>
        <button class="button quiet" @click="copy('link')">{{ words.copyLink }}</button>
        <button
          class="button quiet"
          @click="
            close();
            openFile(source)
          "
        >
          {{ words.openFile }}
        </button>
        <button v-if="delivery.byMessage.has(message.id)" class="button quiet" @click="showDelivery">
          {{ t.inbox.delivery.title }}
        </button>
      </div>
    </header>
    <button v-if="reply" type="button" class="reply button quiet" @click="emit('jump', reply.id)">
      <span aria-hidden="true">↪</span> {{ t.inbox.reply(name(reply.from), time(reply.createdAt)) }}
    </button>
    <p v-if="unavailable" role="status">{{ words.lost }}</p>
    <InboxMessageBody :message="message" @follow="follow" />
    <InboxReferences v-if="hasLinks" class="message-references" :entries="links" :session="linked" />
    <slot />
  </article>
</template>

<style scoped>
.message {
  padding: 12px 0;
  border-top: 1px solid var(--line);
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
  color: var(--muted);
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

.message-references {
  margin-top: 8px;
}
.continued {
  padding-top: 0;
  border-top: 0;
}
.actions {
  border: 1px solid var(--line-strong);
}
</style>
