<script setup lang="ts">
/**
 * Am Ende eines Chats, der gerade aufgeht, was geladen wird (remote-control/339). Dreht sich nur, solange wirklich etwas
 * kommt; sonst steht der Grund da. Sieht anders aus als „Arbeitet“.
 */
import UButton from '@nuxt/ui/components/Button.vue'
import { LoaderCircle } from '@lucide/vue'
import { computed } from 'vue'
import { runTime } from '../../chat/chat-rows'
import { LONG_MS, useElapsed } from '../../composables/use-elapsed'
import { useLate } from '../../composables/use-late'
import { useRemoteText } from '../../composables/use-remote-text'
import { comes, type ChatWait } from '../../sessions/chat-wait'
import ActivityLine from './ActivityLine.vue'

/** Was schneller da ist, soll nicht aufblitzen, auch für Vorleser nicht. */
const SOON_MS = 250

const props = defineProps<{ wait: ChatWait }>()
defineEmits<{ retry: [] }>()
const t = useRemoteText()
const lasts = useLate(SOON_MS)
const turns = computed(() => comes(props.wait) && lasts.value)
const words = computed(() => {
  if (props.wait === 'offline') return t.value.disconnected
  if (props.wait === 'failed') return t.value.notLoaded
  return lasts.value ? t.value.waits.chat[props.wait] : ''
})
const mounted = performance.now()
const elapsed = useElapsed(() => (comes(props.wait) ? mounted : undefined))
const time = computed(() => ((elapsed.value ?? 0) >= LONG_MS ? runTime(elapsed.value ?? 0) : undefined))
</script>

<template>
  <ActivityLine>
    <template #mark>
      <LoaderCircle v-if="turns" class="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
    </template>
    <span role="status">{{ words }}</span>
    <template #end>
      <span v-if="time" class="ml-auto tabular-nums">{{ time }}</span>
      <UButton v-if="wait === 'failed'" color="neutral" variant="outline" @click="$emit('retry')">{{
        t.retry
      }}</UButton>
    </template>
  </ActivityLine>
</template>
