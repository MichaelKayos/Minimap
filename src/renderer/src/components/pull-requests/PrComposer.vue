<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import PrPromptTemplates from './PrPromptTemplates.vue'
import PrDraftContext from './PrDraftContext.vue'
import PrRemoteComposer from './PrRemoteComposer.vue'
import PrDraftFields from './PrDraftFields.vue'
import PrAgentOptions from './PrAgentOptions.vue'
import { api } from '../../app/api'
import { usePrMessages } from '../../composables/use-pr-messages'
import { notCreatedText } from '../../pull-requests/damage'
import { useEnvironmentStore } from '../../stores/environment'
import { usePersonalTargetStore } from '../../stores/personal-target'
import { usePrDraftsStore } from '../../stores/pr-drafts'
import { usePrDispatch, usePrDraft } from '../../composables/use-pr-draft'
import { useWorkContextsStore } from '../../stores/work-contexts'

import { draftBranch, draftTitle, suggestedBase } from '../../work-contexts/pr-draft'

const props = defineProps<{
  pr?: PullRequest | undefined
  contextId?: string | undefined
  prompt?: string | undefined
  planning?: boolean
  newContext?: boolean
  inline?: boolean
}>()
const emit = defineEmits<{ cancel: []; created: [id: string]; started: [contextId: string] }>()
const messages = usePrMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const drafts = usePrDraftsStore()
const contexts = useWorkContextsStore()
const environment = useEnvironmentStore()
const selected = ref('')
const context = computed(() => props.pr?.contextId ?? props.contextId ?? selected.value)
const creating = computed(() => !props.pr && !props.planning)
const remote = computed(() => (props.pr?.platform && !props.pr.worktree ? props.pr : undefined))
const key = computed(() =>
  remote.value
    ? 'review:' + remote.value.id
    : props.pr
      ? 'pr:' + props.pr.id
      : (props.planning ? 'plan:' : 'new:') + context.value
)
const draft = usePrDraft(() => key.value)
const { blocked, error } = usePrDispatch(draft)
const input = ref<HTMLTextAreaElement>()
const branches = ref<string[]>([])
const defaultBase = ref('')
const disabled = computed(() => draft.value.busy || draft.value.submitted)
const title = computed(() => draft.value.title.trim() || draftTitle(draft.value.prompt))
const branch = computed(() => draft.value.branch.trim() || draftBranch(title.value))
const base = computed(() => draft.value.base.trim() || defaultBase.value)
const ready = computed(
  () =>
    draft.value.prompt.trim() &&
    !blocked.value &&
    !disabled.value &&
    (!creating.value || !!(base.value && branch.value && title.value))
)
const unavailable = computed(
  () => props.pr && (!props.pr.contextId || !props.pr.worktree || props.pr.closed || props.pr.merged)
)
function insert(value: string) {
  const current = draft.value
  if (disabled.value || !value) return
  if (current.prompt !== value) current.prompt = [current.prompt, value].filter(Boolean).join('\n\n')
  void nextTick(() => {
    input.value?.focus()
    input.value?.scrollIntoView({ block: 'nearest' })
  })
}
watch(
  () => props.prompt,
  (text) => {
    if (text) insert(text)
  },
  { immediate: true }
)
watch(
  creating,
  async () => {
    if (!creating.value) return
    if (!props.contextId && !props.newContext && !contexts.loaded) void contexts.load()
    try {
      const reply = await api.gitBar.branches()
      if (!reply.ok) return
      branches.value = reply.local.map((b) => b.name)
      defaultBase.value = suggestedBase(reply.local, reply.defaultRemote)
    } catch {
      /* Manuelle Basis bleibt verfügbar. */
    }
  },
  { immediate: true }
)
const planningPath = computed(() => (props.planning ? environment.environment?.path : undefined))
const chooseContext = computed(() => creating.value && !props.contextId && !props.newContext)
const canSend = computed(() => ready.value && !unavailable.value)
const problem = computed(() => {
  const { damage } = draft.value
  if (damage && !blocked.value) return notCreatedText(damage, messages.value.pullRequests.damage)
  return error.value && words.value.errors[error.value]
})
const sendLabel = computed(() => (draft.value.busy ? words.value.starting : words.value.send))
const contextIdForSubmit = computed(() => context.value || undefined)
const showCancel = computed(() => !props.inline && creating.value)
const personal = usePersonalTargetStore()
async function readyToSend() {
  if (!canSend.value) return
  if (props.planning && !planningPath.value) {
    draft.value.error = 'checkout'
    return
  }
  const path = props.pr?.worktree
  if (path && personal.isPersonal(path) && !(await personal.destination(path))) return
  return true
}
async function send() {
  const submitting = key.value
  const current = draft.value
  const text = current.prompt
  if (!(await readyToSend()) || current !== draft.value || submitting !== key.value || !canSend.value) return
  if (text !== current.prompt) {
    current.error = 'promptChanged'
    return
  }
  const result = await drafts.submit(key.value, {
    contextId: contextIdForSubmit.value,
    pr: props.pr,
    planningPath: planningPath.value,
    fields: {
      ...(draft.value.reuse === branch.value ? { reuse: true } : {}),
      title: title.value,
      description: draft.value.description,
      base: base.value,
      branch: branch.value,
      tickets: draft.value.tickets
        .split(/[,\n]/)
        .map((ticket) => ticket.trim())
        .filter(Boolean)
    }
  })
  if (!result || submitting !== key.value) return
  if (result.pr && creating.value) emit('created', result.pr.id)
  emit('started', result.id)
}
</script>
<template>
  <PrRemoteComposer v-if="remote" :pr="remote" :draft-key="key" />
  <p v-else-if="unavailable" role="status">{{ words.unavailable }}</p>
  <form v-else class="pr-draft" @submit.prevent="send">
    <fieldset :disabled="disabled">
      <PrDraftContext v-if="chooseContext" v-model="selected" :locked="!!draft.created" />
      <textarea
        ref="input"
        v-model="draft.prompt"
        rows="3"
        :aria-label="words.message"
        :placeholder="words.message"
        required
      />
      <PrDraftFields
        v-if="creating"
        :draft-key="key"
        :title="title"
        :branch="branch"
        :default-base="defaultBase"
        :branches="branches"
        :context-id="context"
      />
      <PrPromptTemplates v-if="pr" :key="pr.id" :pr="pr" @insert="insert" />
      <div class="line">
        <PrAgentOptions :draft-key="key" :planning="planning" :branch="pr?.branch" />
        <button class="button" type="button" v-if="showCancel" @click="emit('cancel')">
          {{ messages.workContexts.cancel }}
        </button>
        <button type="submit" class="button primary" :disabled="!ready">
          {{ sendLabel }}
        </button>
      </div>
    </fieldset>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <p v-if="draft.created">{{ draft.created.title }} · {{ draft.created.branch }} → {{ draft.created.base }}</p>
  </form>
</template>
<style scoped>
.pr-draft {
  border: 1px solid var(--composer-edge);
  border-radius: var(--composer-radius);
  padding: 10px;
  background: var(--composer-background);
  overflow-wrap: anywhere;
}
fieldset {
  display: grid;
  min-width: 0;
  gap: 8px;
  border: 0;
  margin: 0;
  padding: 0;
}
.line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  color: var(--muted);
}

textarea {
  width: 100%;
  resize: vertical;
}

select,
input {
  max-width: 100%;
}
[role='alert'] {
  color: var(--amber);
}
</style>
