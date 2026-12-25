<script setup lang="ts">
import { isClaudeInstance } from '../../../../shared/accounts/instance'
import { computed, onMounted, provide, useTemplateRef, watch } from 'vue'
import { pageAwareKey } from '../../composables/use-page-context'
import { isCallRefusal } from '../../../../shared/cli-calls/types'
import { useMessages } from '../../composables/use-i18n'
import { useEnvironmentStore } from '../../stores/environment'
import { useSidebarChatStore } from '../../stores/sidebar-chat'
import NativeComposer from '../sessions/NativeComposer.vue'

defineProps<{
  /** Liest eine Datei aus dem Baum beim Loslassen (`useDragStore().marks`), für den Composer. */
  droppedPath: (data: DataTransfer | null) => string | undefined
}>()
const chat = useSidebarChatStore()
provide(pageAwareKey, true)
const environment = useEnvironmentStore()
const t = useMessages()
const composer = useTemplateRef('composer')
const words = computed(() => t.value.sessionDialogs.newSession.native)
const status = computed(() => {
  if (chat.problem === 'start-failed') return words.value.startFailed
  if (chat.problem === 'denied') return t.value.failures.common.executionDenied
  if (chat.problem === 'unavailable')
    return isClaudeInstance(chat.provider) ? words.value.claude.unavailable : words.value.unavailable
  if (isCallRefusal(chat.problem)) return t.value.failures.refusals[chat.problem]
  if (chat.checking) return words.value.checking
  return undefined
})

onMounted(() => void chat.prepare())
watch(
  () => chat.provider,
  () => void chat.prepare()
)
defineExpose({ focus: () => composer.value?.focus() })
</script>

<template>
  <!-- War der Anbieter nicht erreichbar, prüft der nächste Fokus erneut. -->
  <div
    class="sidebar-composer"
    @focusin="chat.problem && chat.problem !== 'start-failed' && !chat.checking && chat.prepare()"
  >
    <p v-if="status" class="composer-status" role="status">{{ status }}</p>
    <NativeComposer
      :key="chat.draftId"
      ref="composer"
      :session-id="chat.draftId"
      :cwd="environment.environment?.path"
      :active-pane="true"
      :snapshot="undefined"
      :capabilities="chat.capabilities"
      :can-send="chat.canSend"
      :busy="chat.starting"
      :draft-provider="chat.providerId"
      :catalog="chat.catalog"
      :dropped-path="droppedPath"
      @submit="chat.send()"
    />
  </div>
</template>

<style scoped>
.sidebar-composer {
  container-type: inline-size;
  flex: none;
  padding: 0 8px 10px;
}

.composer-status {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
