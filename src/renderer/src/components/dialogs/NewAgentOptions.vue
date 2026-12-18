<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DefaultAgent } from '../../../../shared/agent-inbox/profile-presets'
import DefaultAgentChoice from '../sessions/DefaultAgentChoice.vue'
import { useMessages } from '../../composables/use-i18n'
import { useNativeStart } from '../../composables/use-native-start'
import NativeStartPermissions from './NativeStartPermissions.vue'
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
const checkLocked = computed(() => accessAction.value?.method === 'connection' && locked.value)
const canDisconnect = computed(
  () => !claude && authenticated.value && (connection.value === 'ready' || connection.value === 'unavailable')
)
defineExpose({ start, canStart, locked, accepted, profile })
</script>
<template>
  <div class="agent-options">
    <div class="access">
      <div class="provider-summary">
        <span role="status" aria-atomic="true" :class="{ ready: connection === 'ready' }">{{ status }}</span>
      </div>
      <button
        v-if="accessAction"
        class="button"
        :class="{ 'sign-in': accessAction.method === 'signIn' }"
        type="button"
        :disabled="checkLocked"
        @click="check(accessAction.method)"
      >
        {{ accessAction.label }}
      </button>
      <button v-if="canDisconnect" class="button quiet sign-out" type="button" :disabled="locked" @click="disconnect">
        {{ t.nativeChat.nativeManagement.disconnect }}
      </button>
    </div>
    <small v-if="claude" class="claude-hint">{{ words.claude.billing }}</small>
    <template v-if="connection === 'ready'">
      <label class="field">
        <span class="caption">{{ modelLabel }}</span>
        <select v-model="model" :disabled="modelLocked">
          <option v-for="id in models" :key="id" :value="id">{{ id }}</option>
        </select>
      </label>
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
    <p v-if="missingFolder" id="missing-location" role="alert">{{ words.missingFolder }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>
<style scoped>
.agent-options {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.access {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.provider-summary {
  flex: 1 1 230px;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}
.claude-hint {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  grid-column: 1/-1;
}
[role='status'] {
  color: var(--muted);
  font-size: var(--text-m);
}
.ready {
  margin-left: auto;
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
  .agent-options > [role='alert'],
  .access {
    grid-column: 1/-1;
  }
}
</style>
