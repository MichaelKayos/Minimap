<script setup lang="ts">
/**
 * Deine Nachrichten, die am Rechner auf das Ende des Laufs warten, unter dem, was gerade geschieht (remote-control/64).
 * Hängen sie fest, sagt `PausedBar.vue`, warum. Eine, die noch unterwegs ist, steht gleich an ihrem späteren Platz (remote-control/217).
 */
import UButton from '@nuxt/ui/components/Button.vue'
import { Undo2 } from '@lucide/vue'
import { computed } from 'vue'
import type { RemoteQueued } from '../../../../../shared/remote'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import type { Message } from '../../api/sessions'
import ChatMessage from './ChatMessage.vue'

const props = defineProps<{
  waiting: RemoteQueued | undefined
  sending: Message | undefined
  /** Die eigene, die noch unterwegs ist, hat der Rechner schon. */
  received: boolean
  locked: boolean
}>()
defineEmits<{ withdraw: [message: RemoteQueued['messages'][number]] }>()
const t = useRemoteText()
const { online } = useConnection()
const state = computed(() => {
  const { paused, folder, queued } = t.value.waiting
  if (props.waiting?.paused) return paused
  return props.waiting?.folder ? folder : queued
})
</script>

<template>
  <section :aria-label="t.waiting.title">
    <div v-for="message in waiting?.messages" :key="message.id">
      <ChatMessage
        :text="message.text"
        :images="message.images"
        :files="message.files"
        :mentions="message.mentions"
        waits
      >
        <template #state>
          <span class="text-xs text-muted">{{ state }}</span>
          <UButton
            class="min-w-11 justify-center px-2 text-xs text-muted"
            :icon="Undo2"
            color="neutral"
            variant="ghost"
            :ui="{ leadingIcon: 'size-4' }"
            :disabled="locked"
            @click="$emit('withdraw', message)"
            >{{ t.waiting.withdraw }}</UButton
          >
        </template>
      </ChatMessage>
    </div>
    <div v-if="sending" :key="sending.request">
      <ChatMessage
        :text="sending.text"
        :images="sending.images.length"
        :files="sending.files.map(({ name }) => name)"
        :mentions="sending.mentions"
        pending
        waits
        ><template #state
          ><span class="px-2 text-xs text-muted">{{
            received ? t.steps.received : online ? t.steps.sending : t.steps.offline
          }}</span></template
        ></ChatMessage
      >
    </div>
  </section>
</template>

<style scoped>
section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
</style>
