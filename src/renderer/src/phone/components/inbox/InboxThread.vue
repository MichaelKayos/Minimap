<script setup lang="ts">
/** Der Verlauf einer Unterhaltung: Nachrichten wie im Chat, die offene Frage mit ihren Möglichkeiten, dann die offenen Aufträge. */
import { computed } from 'vue'
import type { InboxOrder } from '../../../../../shared/inbox-view'
import type { RemoteInboxChat } from '../../../../../shared/remote/inbox'
import { useRemoteText } from '../../composables/use-remote-text'
import { openQuestion } from '../../inbox/inbox-reply'
import AskCard from '../chat/AskCard.vue'
import ChatMessage from '../chat/ChatMessage.vue'
import ChoiceRows from '../chat/ChoiceRows.vue'
import AgeWord from '../ui/AgeWord.vue'
import InboxOrders from './InboxOrders.vue'

const props = defineProps<{
  chat: RemoteInboxChat
  /** Ob dieses Gerät antworten darf. */ allowed: boolean
  locked: boolean
}>()
defineEmits<{ order: [order: InboxOrder, action: InboxOrder['actions'][number]] }>()
/** Die gewählte Möglichkeit der Frage, die als Nächstes dran ist: ihre Stelle, leer ohne. */
const option = defineModel<string>('option', { required: true })
const t = useRemoteText()
const next = computed(() => openQuestion(props.chat)?.id)
const messages = computed(() =>
  props.chat.messages.map((message, at, all) => {
    const { asks } = message
    const facts = asks && [
      { name: t.value.inbox.recommendation, text: asks.recommendation },
      { name: t.value.inbox.reason, text: asks.reason },
      { name: t.value.inbox.impact, text: asks.impact }
    ]
    return {
      ...message,
      follows: at > 0 && all[at - 1]?.from === message.from,
      facts: facts?.filter(({ text }) => text) ?? [],
      choices: asks?.options.map((label, index) => ({ value: String(index), label })) ?? [],
      word: asks && (asks.decision ? t.value.inbox.asks.decision : t.value.inbox.asks.question)
    }
  })
)
</script>

<template>
  <p v-if="chat.earlier" class="quiet earlier">{{ t.inbox.earlier(chat.earlier) }}</p>
  <template v-for="message in messages" :key="message.id">
    <ChatMessage :text="message.body" :author="message.from" :follows="message.follows" />
    <p class="quiet stamp" :class="{ own: !message.from }">
      <AgeWord :ms="message.agoMs" /><template v-if="message.cut"> · {{ t.inbox.cut }}</template>
    </p>
    <AskCard v-if="message.word && (message.facts.length || message.choices.length)" :label="message.word">
      <template #title>{{ message.word }}</template>
      <dl v-if="message.facts.length" class="facts">
        <template v-for="fact in message.facts" :key="fact.name">
          <dt>{{ fact.name }}</dt>
          <dd>{{ fact.text }}</dd>
        </template>
      </dl>
      <ChoiceRows
        v-if="message.choices.length && message.id === next && allowed"
        v-model="option"
        :label="message.word"
        :choices="message.choices"
        :disabled="locked"
      />
      <ul v-else-if="message.choices.length">
        <li v-for="choice in message.choices" :key="choice.value">{{ choice.label }}</li>
      </ul>
    </AskCard>
    <p v-else-if="message.word" class="status-label status-needs-you asked">
      <span class="status-dot" /><span class="status-word">{{ message.word }}</span>
    </p>
  </template>
  <InboxOrders
    v-if="chat.orders.length"
    :orders="chat.orders"
    :allowed="allowed"
    :locked="locked"
    @act="(order, action) => $emit('order', order, action)"
  />
</template>

<style scoped>
.earlier {
  margin: 8px 0 0;
  text-align: center;
}

.stamp {
  margin: 2px 0 0;
  font-size: var(--text-s);
}

.stamp.own {
  text-align: right;
}

.asked {
  margin: 6px 0 0;
}

dl.facts {
  margin-top: 8px;
}

ul {
  margin: 8px 0 0;
  padding-left: 18px;
}
</style>
