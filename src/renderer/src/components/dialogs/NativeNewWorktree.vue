<script setup lang="ts">
import { computed } from 'vue'
import type { WorktreeForm, WorktreeRequest } from '../../../../shared/new-session'
import { useChatWorktree } from '../../composables/use-chat-worktree'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ info: WorktreeForm | undefined; request: WorktreeRequest | undefined; provider: string }>()
const base = defineModel<string>('base', { required: true })
const pending = defineModel<boolean>('pending', { required: true })
const emit = defineEmits<{ use: [path: string]; back: [] }>()
const messages = useMessages()
const labels = computed(() => messages.value.sessionDialogs.newSession.worktree)
const t = computed(() => messages.value.sessionDialogs.newSession.chatWorktree)
const { path, preparedBranch, incomplete, approved, source, warning, error, stopped, stop, prepare } = useChatWorktree(
  {
    names: () => props.info?.names,
    request: () => props.request,
    provider: () => props.provider
  },
  pending,
  (chosen) => emit('use', chosen)
)
const branchLabel = computed(() => preparedBranch.value || props.info?.names?.branch)
const setupLabel = computed(() => [t.value.setup, source.value].filter(Boolean).join(' '))
const commands = computed(() => approved.value?.join('\n'))
const created = computed(() => !!path.value)
const canCreate = computed(() => !!props.info?.names && props.request?.kind === 'new' && !incomplete.value)
const label = computed(() => (approved.value ? t.value.approve : t.value.prepare))
const target = computed(() => path.value || incomplete.value || props.info?.names?.path)
const useLabel = computed(() => (warning.value ? t.value.ready : t.value.use))
const proceed = computed(() => (created.value ? label.value : t.value.create))
const baseLocked = computed(() => pending.value || created.value)
</script>
<template>
  <section class="new-tree">
    <strong>{{ labels.new }}</strong>
    <template v-if="info?.names">
      <label class="field"
        ><span class="caption">{{ labels.base }}</span>
        <select v-model="base" class="worktree-base" :disabled="baseLocked">
          <option v-for="name in info.bases" :key="name" :value="name">{{ name }}</option>
        </select></label
      >
      <div class="field">
        <span class="caption">{{ labels.branch }}</span><code>{{ branchLabel }}</code>
        <small>{{ target }}</small>
      </div>
      <small v-if="info.dirty">{{ labels.dirty }}</small>
    </template>
    <p v-else role="status">{{ messages.providerSettings.worktreeUnavailable }}</p>
    <p v-if="warning" role="status">{{ warning }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div v-if="approved">
      <p>{{ setupLabel }}</p>
      <pre>{{ commands }}</pre>
    </div>
    <div class="control-row" v-if="pending">
      <span role="status">{{ t.creating }}</span
      ><button type="button" class="button" :disabled="stopped" @click="stop">{{ t.stop }}</button>
    </div>
    <div class="control-row" v-else>
      <button type="button" class="button quiet" @click="emit('back')">{{ t.back }}</button>
      <button v-if="created" type="button" class="button use" @click="emit('use', path)">
        {{ useLabel }}
      </button>
      <button v-if="!warning" type="button" class="button provision" :disabled="!canCreate" @click="prepare">
        {{ proceed }}
      </button>
    </div>
  </section>
</template>
<style scoped>
.new-tree {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}
small,
p {
  color: var(--muted);
  margin: 0;
}
[role='alert'] {
  color: var(--red);
}
pre {
  max-height: 12em;
  margin: 0;
  background: var(--inset);
  padding: 10px;
  white-space: pre-wrap;
  overflow: auto;
  user-select: text;
}
</style>
