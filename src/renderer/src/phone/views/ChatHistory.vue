<script setup lang="ts">
/** Die letzten Beiträge eines Chats: deine Nachrichten rechts, die Antworten des Agenten mit Namen. */
import { computed } from 'vue'
import type { RemoteTurn } from '../../../../shared/remote'
import { useMessages } from '../../composables/use-i18n'
import { providerShortName } from '../../sessions/session-identity'
import { useRemoteText } from '../composables/use-remote-text'
import ChatMessage from './ChatMessage.vue'

const props = defineProps<{ turns: RemoteTurn[]; provider: string }>()
const t = useRemoteText()
const messages = useMessages()
const author = computed(() => providerShortName(props.provider, messages.value.providerSettings) || t.value.agent)
</script>

<template>
  <p v-if="!turns.length" class="empty">{{ t.empty }}</p>
  <template v-else>
    <p class="recent">{{ t.recent }}</p>
    <template v-for="(turn, index) in turns" :key="index">
      <ChatMessage v-if="turn.prompt" :text="turn.prompt" />
      <ChatMessage v-if="turn.answer" :text="turn.answer" :author="author" />
    </template>
  </template>
</template>

<style scoped>
.recent {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
