<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DefaultAgent } from '../../../../shared/agent-inbox/profile-presets'
import DefaultAgentChoice from '../sessions/DefaultAgentChoice.vue'
import { useMessages } from '../../composables/use-i18n'
import { useNativeStart } from '../../composables/use-native-start'
import NativeStartPermissions from './NativeStartPermissions.vue'
import OllamaStartOptions from './OllamaStartOptions.vue'
import NativeStartAccess from './NativeStartAccess.vue'
import { useOllamaStart } from '../../composables/use-ollama-start'
import { ollamaStartable, ollamaStartState } from '../../sessions/ollama-start'
import { targets } from '../../../../shared/provider-settings'
import type { TemplateAgent } from '../../../../shared/workflow/template-agent'
const props = defineProps<{
  allowRoles?: boolean
  allowCreate?: boolean
  initialFolder?: string | undefined
  instanceId: string
  requirement?: TemplateAgent | undefined
}>()
const emit = defineEmits<{ create: [] }>()
const t = useMessages()
const {
  words,
  claude,
  authenticated,
  ownsLogin,
  connection,
  models,
  model,
  effort,
  coding,
  fileApproval,
  profile,
  folders,
  folder,
  status,
  locked,
  accepted,
  error,
  check,
  disconnect,
  start: startChat,
  canStart
} = useNativeStart(props.initialFolder, props.instanceId, props.requirement)
// Ollama: eigene Zustände, Modell mit Fähigkeit und „Denken“ statt der allgemeinen Modellwahl (ollama-integration/08).
const ollama = props.instanceId === targets.ollama.instanceId
const { status: loaded, think, preferred, recheck } = useOllamaStart(ollama, { model, effort, check })
const ollamaStatus = computed(() => (ollama ? loaded.value : undefined))
/** Die allgemeine Modellwahl; bei Ollama wählt `OllamaStartOptions.vue` das Modell mit seiner Fähigkeit. */
// Bei Ollama nennt `OllamaStartOptions.vue` den Zustand; scheitert danach die Verbindung (etwa die Regeln des
// Ordners), steht ihr Wort mit „Erneut prüfen“ darunter.
const showAccess = computed(() => {
  const local = ollamaStatus.value
  return !local || (ollamaStartable(ollamaStartState(local)) && connection.value !== 'ready')
})
const anyModel = computed(() => connection.value === 'ready' && !ollamaStatus.value)
const role = ref<DefaultAgent | ''>('')
const agent = computed(() => (props.allowRoles && role.value ? t.value.inboxProfile.presets[role.value] : undefined))
function start(name: string, prompt: string) {
  if (!agent.value) return startChat(name, prompt)
  const [title, instructions] = agent.value
  return startChat(name.trim() || title || '', [instructions, prompt.trim()].filter(Boolean).join('\n\n'))
}
const locationChoices = computed(() =>
  folders.value.map(({ key, path, busy }) => ({ key, label: busy ? path + ' · ' + words.value.busy : path }))
)
const showCreate = computed(() => props.allowCreate && connection.value === 'ready')
const folderHint = computed(() => (folder.value ? undefined : 'missing-location'))
const modelLabel = computed(() =>
  fileApproval.value ? words.value.model : words.value.model + ' · ' + words.value.readOnly
)
const modelLocked = computed(() => locked.value || props.requirement?.mode === 'configured')
const accessAction = computed(() => {
  if (!claude && connection.value === 'sign-in-required')
    return { method: 'signIn' as const, label: words.value.signIn }
  if (ownsLogin.value) return { method: 'cancelSignIn' as const, label: words.value.cancel }
  if (connection.value && connection.value !== 'ready')
    return { method: 'connection' as const, label: words.value.retry }
  return undefined
})
const showRoles = computed(() => props.allowRoles && connection.value === 'ready')
const missingFolder = computed(() => connection.value === 'ready' && !folder.value)
const alert = computed(() => (missingFolder.value ? words.value.missingFolder : error.value))
const alertId = computed(() => (missingFolder.value ? 'missing-location' : undefined))
const billing = computed(() => (claude ? words.value.claude.billing : undefined))
const checkLocked = computed(() => accessAction.value?.method === 'connection' && locked.value)
const canDisconnect = computed(
  () => !claude && authenticated.value && (connection.value === 'ready' || connection.value === 'unavailable')
)
defineExpose({ start, canStart, locked, accepted, profile })
</script>
<template>
  <div class="agent-options">
    <OllamaStartOptions
      v-if="ollamaStatus"
      v-model:model="model"
      v-model:think="think"
      :status="ollamaStatus"
      :preferred="preferred"
      :locked="modelLocked"
      @recheck="recheck"
    />
    <NativeStartAccess
      v-if="showAccess"
      :status="status"
      :ready="connection === 'ready'"
      :action="accessAction"
      :check-locked="checkLocked"
      :can-disconnect="canDisconnect"
      :locked="locked"
      :hint="billing"
      @check="check"
      @disconnect="disconnect"
    />
    <label v-if="anyModel" class="field">
      <span class="caption">{{ modelLabel }}</span>
      <select v-model="model" :disabled="modelLocked">
        <option v-for="id in models" :key="id" :value="id">{{ id }}</option>
      </select>
    </label>
    <template v-if="connection === 'ready'">
      <label class="field">
        <span class="caption">{{ words.folder }}</span>
        <select
          name="agent-folder"
          v-model="folder"
          :disabled="locked"
          :aria-invalid="!folder"
          :aria-describedby="folderHint"
        >
          <option v-if="!folder" disabled value="">{{ words.chooseFolder }}</option>
          <option v-for="item in locationChoices" :key="item.key" :value="item.key">{{ item.label }}</option>
        </select>
      </label>
      <button
        type="button"
        class="button quiet new-chat-worktree"
        v-if="showCreate"
        :disabled="locked"
        @click="emit('create')"
      >
        {{ t.sessionDialogs.newSession.worktree.new }}
      </button>
      <NativeStartPermissions v-model="profile" :available="fileApproval" :coding="coding" :locked="locked" />
    </template>
    <DefaultAgentChoice v-if="showRoles" v-model="role" :disabled="locked" />
    <p v-if="alert" :id="alertId" role="alert">{{ alert }}</p>
  </div>
</template>
<style scoped>
.agent-options {
  display: grid;
  gap: 12px;
  min-width: 0;
}
[role='alert'] {
  color: var(--red);
  margin: 0;
}
select {
  max-width: 100%;
  width: 100%;
}
@media (min-width: 600px) {
  .agent-options {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: end;
  }
  .agent-options > [role='alert'] {
    grid-column: 1/-1;
  }
}
</style>
