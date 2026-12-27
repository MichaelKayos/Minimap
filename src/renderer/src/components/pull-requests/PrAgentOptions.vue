<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { usePrDraft } from '../../composables/use-pr-draft'
import { canApprove } from '../../sessions/native-options'
import { targets } from '../../../../shared/provider-settings'
const props = defineProps<{ draftKey: string; planning: boolean; branch?: string | null | undefined }>()
const draft = usePrDraft(() => props.draftKey)
const settings = useProviderSettingsStore()
const messages = useMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const models = ref<string[]>([])
const approval = ref(false)
let pending = 0
watch(
  () => draft.value.provider,
  async (provider) => {
    const version = ++pending
    models.value = []
    approval.value = false
    try {
      const instance = await settings.startInstance(provider)
      if (version !== pending || !instance) return
      const reply = await api.native.capabilities(instance)
      if (version !== pending || !('value' in reply)) return
      models.value = reply.value.models.map((model) => model.id)
      approval.value = canApprove(reply.value)
    } catch {
      /* Beim Senden wird die Verfügbarkeit erneut geprüft. */
    }
  },
  { immediate: true }
)
</script>
<template>
  <select
    v-model="draft.provider"
    @change="
      draft.model = undefined;
      draft.approval = false
    "
    :disabled="!!draft.session"
    :aria-label="words.agent"
  >
    <option :value="targets.claudeChat.instanceId">{{ words.claude }}</option>
    <option :value="targets.chat.instanceId">{{ words.codex }}</option>
  </select>
  <select v-if="models.length" v-model="draft.model" :aria-label="messages.nativeOptions.model">
    <option :value="undefined">{{ messages.nativeOptions.providerDefault }}</option>
    <option v-for="model in models" :key="model" :value="model">{{ model }}</option>
  </select>
  <label v-if="approval && !planning"
    ><input type="checkbox" v-model="draft.approval" />{{ messages.nativeOptions.profiles.approval }}</label
  >
  <span
    >{{ branch || (planning ? words.planning : words.local) }} ·
    {{ draft.approval ? messages.nativeOptions.profiles.approval : words.readOnly }}</span
  >
</template>
<style scoped>
span {
  flex: 1;
  font-size: var(--text-s);
}
select {
  max-width: 100%;
}
label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
}
</style>
