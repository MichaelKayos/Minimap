<script setup lang="ts">
/**
 * „Interaktiv darstellen …“ im Plus-Menü des Composers (native-agent-sessions/47, Q12): öffnet die Bitte an den
 * Agenten als Absicht mit Vorschau des Texts, der tatsächlich gesendet wird. Bezug ist die jüngste offene Interaktion
 * der Session, ohne eine die letzte Antwort.
 */
import { computed } from 'vue'
import { useChatBridge } from '../../composables/use-chat-bridge'
import { useMessages } from '../../composables/use-i18n'
import { bindInChat, chatItems, requestMessage } from '../../interactions/chat-binding'
import { byUrgency } from '../../interactions/frame-words'
import { useInteractionsStore } from '../../stores/interactions'

const props = defineProps<{ sessionId: string }>()
const t = useMessages()
const chat = computed(() => t.value.interactions.chat)
const store = useInteractionsStore()
const bridge = useChatBridge()

const subjectItem = computed(
  () =>
    chatItems(store.items, props.sessionId, new Set())
      .filter((one) => one.state === 'pending')
      .sort(byUrgency)[0]
)

function request(): void {
  if (!bridge) return
  const item = subjectItem.value
  const seen = item && { sessionId: props.sessionId, interactionId: item.interactionId, version: item.version }
  bridge.begin({
    kind: 'request',
    key: `request:${item?.interactionId ?? ''}`,
    subject: item ? t.value.interactions.questionName(item.title, item.question.text) : chat.value.latestAnswer,
    refusal: () => {
      const state = bridge.state.value
      if (!seen) return state === 'free' ? undefined : chat.value.refusal[state]
      const current = store.items.find((one) => one.interactionId === seen.interactionId)
      const bound = bindInChat(current, seen, state, 'ask')
      return 'reason' in bound ? chat.value.refusal[bound.reason] : undefined
    },
    released: () => requestMessage(chat.value, item)
  })
}
</script>
<template>
  <button v-if="bridge" type="button" class="button quiet" @click="request">{{ chat.request }}</button>
</template>
