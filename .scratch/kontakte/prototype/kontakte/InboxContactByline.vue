<script setup lang="ts">
/**
 * Absender und Empfänger einer Nachricht mit Kontakten (V4, V5, Ticket 07): der Absender mit Initialen und Namen als
 * Knopf zur Kontaktkarte, die Rolle aus dem Kontakt, die Empfänger mit Kontaktnamen; der Ich-Kontakt heißt unter den
 * Empfängern wie `human:owner` („dich“). Eine unbekannte `human:<id>` steht als ID mit dem Wort *unbekannt*. Beim Bau
 * geht das in die Kopfzeile von `InboxMessageRow.vue` ein.
 */
import { computed } from 'vue'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import { INBOX_OWNER, nameOf } from '@src/renderer/src/agent-inbox/threads'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import ContactMark from './ContactMark.vue'
import { contactOf, type ContactEntry } from './kontakte'
import { useContactWords } from './texte'

const props = defineProps<{
  message: InboxMessage
  entries: ContactEntry[]
  profiles: AgentProfile[]
  self: string | null
}>()
const emit = defineEmits<{ open: [id: string] }>()
const t = useMessages()
const words = useContactWords()
const sender = computed(() => contactOf(props.message.from, props.entries))
const unknown = computed(() => !sender.value && props.message.from.startsWith('human:') && props.message.from !== INBOX_OWNER)

function name(participant: string): string {
  if (participant === INBOX_OWNER || participant === `human:${props.self}`) return t.value.inbox.you
  return contactOf(participant, props.entries)?.name ?? nameOf(participant, props.profiles, t.value.inbox.owner)
}
const recipients = computed(() => t.value.inbox.recipients(props.message.to.map(name).join(', ')))
</script>

<template>
  <span class="contact-byline">
    <button v-if="sender" type="button" class="who" @click="emit('open', sender.id)">
      <ContactMark :id="sender.id" :name="sender.name" :kind="sender.kind" />{{ sender.name }}
    </button>
    <strong v-else class="who"
      >{{ name(message.from) }}<span v-if="unknown" class="unknown"> · {{ words.unknown }}</span></strong
    >
    <span v-if="sender?.role" class="role">{{ sender.role }}</span>
    <span class="kind">{{ t.inbox.kinds[message.kind] }}</span>
    <span class="to">{{ recipients }}</span>
  </span>
</template>

<style scoped>
.contact-byline {
  display: contents;
}

/* Die Kopfzeile ist ein Flex mit Zeit und Menü; der Absender steht vorn. */
.contact-byline > * {
  order: -1;
}

.who {
  display: inline-flex;
  align-items: center;
  padding: 0;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

button.who:hover {
  text-decoration: underline;
}

.who :deep(.contact-mark) {
  width: 20px;
  height: 20px;
  margin-inline-end: 6px;
}

.role,
.kind,
.to,
.unknown {
  color: var(--muted);
  font-size: var(--text-s);
}

.kind {
  font-weight: 600;
}

.kind::before {
  margin-inline-end: 8px;
  font-weight: 400;
  content: '·';
}
</style>
