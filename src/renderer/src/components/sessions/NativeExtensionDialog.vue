<script setup lang="ts">
import { computed, ref, shallowRef, onMounted, onScopeDispose, watch, useId } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { InventoryRecord } from '../../../../shared/sessions/native-inventory'
import type {
  ExtensionResponse,
  ExtensionRequest,
  ExtensionReason
} from '../../../../shared/sessions/native-extensions'
import { MAX_PROMPT } from '../../../../shared/contract/values'
import type { Draft } from '../../stores/native-chat'
import { useNativeExtensions } from '../../stores/native-extensions'
import { useMessages } from '../../composables/use-i18n'
import { sourceLabel } from '../../sessions/native-inventory'
import ModalDialog from '../ui/ModalDialog.vue'
import NativeExtensionCatalog from './NativeExtensionCatalog.vue'

const props = defineProps<{ snapshot: NativeSnapshot; draft: Draft; server: InventoryRecord; enabled: boolean }>()
const emit = defineEmits<{ close: []; proposed: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeExtensions)
const store = useNativeExtensions()
const heading = useId()
const { sessionId, sequence } = props.snapshot
const draft = props.draft
const model = props.draft.options?.model
const source = computed(() => sourceLabel(props.snapshot.providerId, props.server, messages.value.nativeInventory))
const state = shallowRef<Exclude<ExtensionResponse, { reason: unknown }>>()
const problem = ref<ExtensionReason>()
const busy = ref(false)
const added = ref(false)
const tooLong = ref(false)
const active = computed(
  () =>
    props.enabled &&
    props.snapshot.sessionId === sessionId &&
    props.snapshot.sequence === sequence &&
    props.draft.options?.model === model
)
const info = computed(() => (state.value?.kind === 'output' ? undefined : state.value))
const output = computed(() => (state.value?.kind === 'output' ? state.value : undefined))
const disabled = computed(() => !active.value || busy.value)
const actionLabel = computed(() => (info.value?.kind === 'setup' ? t.value.start : t.value.call))
const outputLabel = computed(() => (output.value?.failed ? t.value.failed : t.value.result))
const body = computed(() => output.value?.text || t.value.noText)
const addLabel = computed(() => (added.value ? t.value.added : t.value.add))
const disableAdd = computed(() => added.value || !output.value?.text || disabled.value)
const closeLabel = computed(() => (busy.value ? t.value.cancel : t.value.back))
let disposed = false
async function request(input: ExtensionRequest) {
  if (disabled.value) return
  busy.value = true
  problem.value = undefined
  const response = await store.execute(input).catch(() => undefined)
  if (disposed || !active.value) return
  busy.value = false
  if (!response || 'reason' in response) {
    problem.value = response?.reason ?? (input.action === 'call' ? 'unconfirmed' : 'failed')
    if (problem.value !== 'invalid') state.value = undefined
    return
  }
  state.value = response
}
function inspect() {
  const { name, version, source, location } = props.server
  if (!model || !version || !active.value) {
    problem.value = 'changed'
    return
  }
  void request({ action: 'inspect', sessionId, target: { name, version, source, location, model } })
}
function propose(prompt: string) {
  if (disabled.value) return
  const next = [props.draft.text, prompt].filter(Boolean).join('\n\n')
  if (next.length > MAX_PROMPT) {
    tooLong.value = true
    return
  }
  draft.text = next
  emit('proposed')
}
function review(tool: string, json: string) {
  if (state.value?.kind === 'catalog')
    void request({ action: 'review', sessionId, tool, json, token: state.value.token })
}
function approve() {
  const current = state.value
  if (!current || current.kind === 'output' || current.kind === 'catalog') return
  const action = current.kind === 'setup' ? 'list' : 'call'
  void request({ action, sessionId, token: current.token, confirmed: true })
}
function add() {
  const current = output.value
  if (!current?.text || added.value || disabled.value) return
  const quote = current.text.replace(/^/gm, '> ')
  const next = [props.draft.text, props.server.name + ' · ' + current.tool, quote].filter(Boolean).join('\n\n')
  if (next.length > MAX_PROMPT) {
    tooLong.value = true
    return
  }
  draft.text = next
  added.value = true
}
function cancel() {
  if (disposed) return
  disposed = true
  void store.execute({ action: 'cancel', sessionId }).catch(() => undefined)
}
onMounted(inspect)
onScopeDispose(cancel)
watch(active, (value) => {
  if (!value) {
    cancel()
    emit('close')
  }
})
</script>
<template>
  <ModalDialog class="modal-dialog extension-dialog" :aria-labelledby="heading" return-focus @close="emit('close')">
    <h1 :id="heading">{{ t.title }} · {{ server.name }}</h1>
    <small>{{ source }}</small>
    <div class="content">
      <section v-if="info">
        <pre class="target">{{ info.command }}</pre>
        <p>{{ messages.nativeOptions.cwd }} · {{ info.folder }}</p>
        <p class="warning">{{ t[info.transport] }}</p>
        <NativeExtensionCatalog
          v-if="info.kind === 'catalog'"
          :tools="info.tools"
          :partial="info.partial"
          :session-id="sessionId"
          @propose="propose"
          :disabled="disabled"
          @review="review"
        />
        <template v-else>
          <template v-if="info.kind === 'confirmation'">
            <strong>{{ info.tool }}</strong>
            <pre>{{ info.json }}</pre>
            <p>{{ t.confirm }}</p>
          </template>
          <button type="button" class="button primary approve" :disabled="disabled" @click="approve">
            {{ actionLabel }}
          </button>
        </template>
      </section>
      <section v-if="output">
        <strong>{{ output.tool }} · {{ outputLabel }}</strong>
        <pre>{{ body }}</pre>
        <p v-if="output.partial">{{ t.partial }}</p>
        <p>{{ t.local }}</p>
        <button class="button add-result" type="button" :disabled="disableAdd" @click="add">
          {{ addLabel }}
        </button>
      </section>
      <p v-if="busy" role="status">{{ t.working }}</p>
      <p v-if="problem" role="alert">{{ t.reasons[problem] }}</p>
      <p v-if="tooLong" role="alert">{{ messages.nativeChat.tooLong }}</p>
    </div>
    <footer>
      <button class="button quiet" type="button" @click="emit('close')">{{ closeLabel }}</button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.extension-dialog {
  width: min(510px, 94vw);
  max-height: 88vh;
  box-sizing: border-box;
  padding: 16px;
  white-space: normal;
  line-height: 1.45;
  font-size: var(--text-m);
  color: var(--text);
  overflow-wrap: anywhere;
}
.extension-dialog[open] {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
h1 {
  font-size: var(--text-base);
  margin: 0;
}
small,
p {
  color: var(--muted);
  margin: 5px 0;
}
.content {
  overflow: auto;
  min-height: 0;
}
.content :deep(pre) {
  user-select: text;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: 27vh;
  overflow: auto;
  background: var(--inset);
  padding: 8px;
  border-radius: var(--radius-m);
  font-family: var(--mono);
}
.warning {
  color: var(--text);
  margin-block: 12px;
}
footer {
  display: flex;
  justify-content: flex-end;
}
[role='alert'] {
  color: var(--red);
}
</style>
