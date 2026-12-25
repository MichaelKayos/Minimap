<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, shallowRef, useId, watch } from 'vue'
import { X, RefreshCw } from '@lucide/vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { Automation, AutomationCommand, AutomationConfig } from '../../../../shared/sessions/native-automation'
import type { SessionId } from '../../../../shared/brands'
import { isProjectStop, type ProjectStop } from '../../../../shared/cli-calls/types'
import { MAX_PROMPT } from '../../../../shared/contract/values'
import type { Draft } from '../../stores/native-chat'
import { api } from '../../app/api'
import { useNativeAutomations } from '../../stores/native-automations'
import { useMessages } from '../../composables/use-i18n'
import { useInterval } from '../../composables/use-dom-event'
import ModalDialog from '../ui/ModalDialog.vue'
import NativeScheduleForm from './NativeScheduleForm.vue'
import NativeScheduleItem from './NativeScheduleItem.vue'
const props = defineProps<{
  snapshot: NativeSnapshot
  draft: Draft
  title: string
  cwd?: string | undefined
  disabled: boolean
}>()
const emit = defineEmits<{ close: [] }>()
const id = useId()
const messages = useMessages()
const t = computed(() => messages.value.nativeAutomation)
const jobs = useNativeAutomations()
const list = shallowRef<Automation[]>([])
const editing = shallowRef<Automation | null>()
const busy = ref(false)
const loaded = ref(false)
const problem = ref<'failed' | 'blocked' | 'conflict' | 'tooLong' | ProjectStop>()
const problemText = computed(() => {
  const found = problem.value
  if (isProjectStop(found)) return messages.value.failures.refusals[found]
  return found && t.value[found]
})
const disabled = computed(() => props.disabled || busy.value || !loaded.value)
const folder = computed(() =>
  props.snapshot.phase === 'active' ? props.snapshot.config.cwd : (props.cwd ?? props.snapshot.lastRun?.config.cwd)
)
const sessionId = props.snapshot.sessionId
let generation = 0
onScopeDispose(() => generation++)
watch(
  () => props.snapshot.sessionId,
  () => emit('close')
)
async function refresh() {
  if (busy.value || props.disabled) return
  const token = ++generation
  const result = await api.native.automations(sessionId).catch(() => undefined)
  if (token !== generation) return
  if (result && 'value' in result) {
    list.value = result.value
    loaded.value = true
    if (problem.value === 'failed') problem.value = undefined
  } else problem.value = 'failed'
}
onMounted(refresh)
watch(() => jobs.revision, refresh)
useInterval(
  () => void refresh(),
  10000,
  () => editing.value === undefined && !busy.value
)
async function update(input: AutomationCommand) {
  if (disabled.value) return
  const token = ++generation
  busy.value = true
  problem.value = undefined
  const result = await jobs.update(input).catch(() => undefined)
  if (token !== generation) return
  busy.value = false
  if (result && 'value' in result) {
    editing.value = undefined
    list.value = result.value
  } else {
    const reason = result?.reason
    problem.value = isProjectStop(reason) ? reason : reason === 'busy' ? 'conflict' : 'blocked'
  }
}
function action({ id, revision }: Automation, action: 'pause' | 'remove' | 'run') {
  const key = { sessionId, id, revision }
  if (action === 'run') void update({ ...key, action, confirmed: true })
  else void update({ ...key, action })
}
function save(config: AutomationConfig) {
  const job = editing.value
  void update({
    action: 'save',
    sessionId,
    id: job?.id ?? crypto.randomUUID(),
    revision: job?.revision ?? 0,
    config,
    confirmed: true
  })
}
async function open(id: SessionId) {
  const result = await jobs.open(id).catch(() => false)
  if (result) emit('close')
  else problem.value = 'failed'
}
function follow(text: string) {
  if (disabled.value) return
  const draft = props.draft
  const combined = draft.text ? draft.text + '\n\n' + text : text
  if (combined.length > MAX_PROMPT) {
    problem.value = 'tooLong'
    return
  }
  draft.text = combined
  emit('close')
}
function back() {
  editing.value = undefined
  problem.value = undefined
  void refresh()
}
</script>
<template>
  <ModalDialog class="modal-dialog native-automations" :aria-labelledby="id" return-focus @close="emit('close')">
    <header>
      <h1 :id="id">{{ t.label }}</h1>
      <button class="icon-button" type="button" :aria-label="t.refresh" :disabled="busy" @click="refresh">
        <RefreshCw :size="15" aria-hidden="true" />
      </button>
      <button class="icon-button" type="button" :aria-label="t.close" @click="emit('close')">
        <X :size="16" aria-hidden="true" />
      </button>
    </header>
    <div class="content">
      <strong>{{ title }}</strong>
      <p>{{ folder }}</p>
      <p>{{ t.intro }}</p>
      <NativeScheduleForm
        v-if="editing !== undefined"
        :snapshot="snapshot"
        :job="editing ?? undefined"
        :disabled="disabled"
        @save="save"
        @cancel="back"
      />
      <template v-else>
        <button type="button" class="button primary new" :disabled="disabled" @click="editing = null">
          {{ t.add }}
        </button>
        <p v-if="loaded && !list.length">{{ t.empty }}</p>
        <NativeScheduleItem
          v-for="job in list"
          :key="job.id"
          :job="job"
          :disabled="disabled"
          @draft="follow"
          @open="open"
          @edit="editing = job"
          @action="action(job, $event)"
        />
      </template>
    </div>
    <p v-if="problem" role="alert">{{ problemText }}</p>
  </ModalDialog>
</template>
<style scoped>
.native-automations {
  box-sizing: border-box;
  max-height: 88vh;
  width: min(562px, 94vw);
  padding: 0;
  overflow-wrap: anywhere;
  white-space: normal;
  color: var(--text);
  font-size: var(--text-m);
  line-height: 1.45;
}
.native-automations[open] {
  display: flex;
  flex-direction: column;
}
header {
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--line);
  padding: 12px 18px;
}
h1 {
  font-size: var(--text-base);
  margin: 0 auto 0 0;
}
.content {
  padding: 14px 18px;
  overflow: auto;
  min-height: 0;
}
.native-automations :deep(p) {
  margin: 4px 0;
  color: var(--muted);
}
.native-automations [role='alert'] {
  padding: 10px 18px;
  color: var(--red);
}
.new {
  margin-block: 12px;
}
</style>
