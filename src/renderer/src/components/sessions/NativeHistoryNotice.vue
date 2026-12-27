<script setup lang="ts">
import { computed } from 'vue'
import { useSessionsStore } from '../../stores/sessions'
import { useMessages } from '../../composables/use-i18n'

const sessions = useSessionsStore()
const t = useMessages()
const explanation = computed(() => {
  const words = t.value.nativeChat.nativeManagement
  if (sessions.nativeFailure === 'corrupt') return words.corrupt
  if (sessions.nativeFailure === 'unsupported-version') return words.newer
  return words.unreadable
})
</script>
<template>
  <div v-if="sessions.nativeFailure" role="alert" class="notice">
    {{ explanation }}
    <button class="button" type="button" :disabled="sessions.retrying" @click="sessions.retryNative">
      {{ t.sessionDialogs.newSession.native.retry }}
    </button>
  </div>
</template>
