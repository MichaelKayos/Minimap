<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useNativeChatStore } from '../../stores/native-chat'

const props = defineProps<{ sessionId: SessionId }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.historySave)
const sessions = useSessionsStore()
const chat = useNativeChatStore()
const unsaved = computed(() => sessions.sessions?.some((item) => item.id === props.sessionId && item.historyUnsaved))
const failed = ref(false)
async function retry() {
  const result = await chat.saveHistory(props.sessionId).catch(() => undefined)
  failed.value = !result || 'reason' in result
}
watch(unsaved, () => {
  failed.value = false
})
</script>
<template>
  <div v-if="unsaved">
    <span role="alert">{{ failed ? t.failed : t.warning }}</span>
    <button type="button" class="button quiet save-history" @click="retry">{{ t.retry }}</button>
  </div>
</template>
