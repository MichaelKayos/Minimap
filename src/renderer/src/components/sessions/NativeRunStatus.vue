<script setup lang="ts">
import { computed } from 'vue'
import { isOccupied } from '../../../../shared/sessions/native-reason'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeReason } from '../../../../shared/sessions/native-values'
import { failureHint } from '../../sessions/provider-diagnostics'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  resend?: boolean
  snapshot: NativeSnapshot | undefined
  reason: NativeReason | undefined
  busy: boolean
  disconnected: boolean
  refused: boolean
  fallback: string
}>()
const emit = defineEmits<{ resume: []; retry: []; 'accept-login': [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const problem = computed(() => {
  const text = t.value
  if (props.disconnected) return text.error
  if (!props.refused) return undefined
  if (props.reason === 'storage') return messages.value.failures.newSession.storage
  if (props.reason === 'wrong-account') return text.loginChanged
  if (props.reason === 'signed-out') return text.accountChanged
  if (props.reason === 'missing-folder') return text.folderMissing
  if (props.reason === 'session-not-found' || props.reason === 'wrong-session') return text.threadMissing
  if (isOccupied(props.reason)) return text.occupied
  return failureHint(messages.value, props.snapshot?.providerId, props.reason) ?? props.fallback
})
</script>
<template>
  <div v-if="problem" class="notice" role="alert">
    {{ problem }}
    <button
      v-if="!disconnected && reason === 'wrong-account'"
      type="button"
      class="button"
      :disabled="busy"
      @click="emit('accept-login')"
    >
      {{ t.acceptLogin }}
    </button>
    <button type="button" class="button" @click="emit('retry')">{{ t.retry }}</button>
  </div>
  <p v-if="snapshot?.phase === 'active' && snapshot.control" role="status">{{ t[snapshot.control] }}</p>
  <template v-if="snapshot?.phase === 'ended'">
    <p v-if="resend" role="status">{{ messages.status.unclearSession }}</p>
    <p v-else-if="snapshot.lastRun?.result.kind === 'unknown'" role="status">{{ t.lost }}</p>
    <button class="button resume" type="button" :disabled="busy" @click="emit('resume')">
      {{ resend ? t.sendAgain : messages.sessionDialogs.resume.resume }}
    </button>
  </template>
</template>
<style scoped>
.notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--red);
}
p {
  color: var(--muted);
  margin: 4px 0;
}
</style>
