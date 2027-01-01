<script setup lang="ts">
/**
 * Am Ende eines Chats, der gerade aufgeht, was geladen wird (remote-control/339). Dreht sich nur, solange wirklich etwas
 * kommt; sonst steht der Grund da. Sieht anders aus als „Arbeitet“.
 */
import UButton from '@nuxt/ui/components/Button.vue'
import { LoaderCircle } from '@lucide/vue'
import { useRemoteText } from '../../composables/use-remote-text'
import { comes, type ChatWait } from '../../sessions/chat-wait'
import ActivityLine from './ActivityLine.vue'

defineProps<{ wait: ChatWait }>()
defineEmits<{ retry: [] }>()
const t = useRemoteText()
</script>

<template>
  <ActivityLine :class="{ comes: comes(wait) }">
    <template #mark>
      <LoaderCircle v-if="comes(wait)" class="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
    </template>
    <span role="status">{{
      wait === 'offline' ? t.disconnected : wait === 'failed' ? t.notLoaded : t.waits.chat[wait]
    }}</span>
    <template #end>
      <UButton v-if="wait === 'failed'" color="neutral" variant="outline" @click="$emit('retry')">{{
        t.retry
      }}</UButton>
    </template>
  </ActivityLine>
</template>

<style scoped>
/* Erst nach einem Augenblick: Was gleich da ist, soll nicht aufblitzen. */
.comes {
  animation: appear 0.2s 0.25s both;
}

@keyframes appear {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .comes {
    animation-duration: 0.01ms;
  }
}
</style>
