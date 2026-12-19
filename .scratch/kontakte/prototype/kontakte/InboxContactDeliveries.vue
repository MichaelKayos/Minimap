<script setup lang="ts">
/**
 * Zustellungen an Menschen (E5, V6, Ticket 07): Eine Nachricht an einen Personenkontakt startet keinen Turn; sie steht
 * als „an Mara Schulz · offen“ unter der Nachricht, so lange, bis dieser Mensch im selben Chat antwortet; danach steht
 * dort „beantwortet“ (grüner Punkt wie „erledigt“ bei Agenten). Offen zählt sie nur bei dem Menschen, dessen Ich-Kontakt
 * sie adressiert. Steht neben den Zustellungen an Agenten (`InboxMessageDeliveries.vue`).
 */
import { computed } from 'vue'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { contactOf, type ContactEntry } from './kontakte'
import { useContactWords } from './texte'

const props = defineProps<{
  message: InboxMessage
  /** Die Nachrichten des Chats; eine spätere Nachricht des Empfängers beantwortet die Zustellung. */
  thread: readonly InboxMessage[]
  entries: ContactEntry[]
  self: string | null
}>()
const emit = defineEmits<{ open: [id: string] }>()
const t = useMessages()
const words = useContactWords()
const people = computed(() =>
  props.message.to
    .filter((to) => to.startsWith('human:') && to !== `human:${props.self}`)
    .map((to) => ({
      to,
      contact: contactOf(to, props.entries),
      answered: props.thread.some((other) => other.from === to && other.createdAt > props.message.createdAt)
    }))
)
</script>

<template>
  <ul v-if="people.length" class="contact-deliveries">
    <li v-for="{ to, contact, answered } in people" :key="to">
      <button type="button" class="delivery-button" :disabled="!contact" @click="contact && emit('open', contact.id)">
        {{ t.inbox.recipients(contact?.name ?? to.slice('human:'.length)) }}
        <span class="delivery-status" :data-answered="answered || undefined"
          ><span class="mark" aria-hidden="true"></span
          >{{ answered ? words.delivery.answered : words.delivery.open }}</span
        >
      </button>
    </li>
  </ul>
</template>

<style scoped>
.contact-deliveries {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.delivery-button {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: baseline;
  padding: 0 2px;
  border: 0;
  border-radius: var(--radius-s);
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  text-align: start;
  cursor: pointer;
}

.delivery-button:hover:enabled {
  color: var(--text);
  background: var(--hover);
}

.delivery-status {
  font-weight: 600;
}

/* Offen bei einem anderen Menschen ist kein Zustand, der dich braucht: hohler Punkt, keine Statusfarbe. */
.mark {
  display: inline-block;
  box-sizing: border-box;
  width: 7px;
  height: 7px;
  margin-inline-end: 4px;
  border: 1px solid currentColor;
  border-radius: var(--radius-round);
}

[data-answered] {
  color: var(--green);
}

[data-answered] .mark {
  background: currentColor;
}
</style>
