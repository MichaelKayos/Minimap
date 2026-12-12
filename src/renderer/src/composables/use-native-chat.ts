import type { InferOutput } from 'valibot'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { conversation } from '../../../shared/contract/native'
import {
  applyNativeEvent,
  nativeStatus,
  type NativeEvent,
  type NativeSnapshot
} from '../../../shared/sessions/native-session'
import type { NativeReason } from '../../../shared/sessions/native-values'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { contextFailure, readAttachments } from '../sessions/native-references'
import { nextOptions } from '../sessions/native-options'
import { api } from '../app/api'
import { useNativeChatStore } from '../stores/native-chat'
import { useNativeStream } from './use-native-stream'

type Conversation = InferOutput<typeof conversation>

function useConversation(sessionId: SessionId) {
  const stream = useNativeStream(sessionId)
  const store = useNativeChatStore()
  const snapshot = shallowRef<NativeSnapshot>()
  const disconnected = ref(false)
  let disposed = false
  const backlog: NativeEvent[] = []
  let loading = false

  function reset(value: Conversation) {
    if (disposed || value.snapshot.sessionId !== sessionId || value.snapshot.sequence < (snapshot.value?.sequence ?? 0))
      return
    stream.reset(value.history)
    snapshot.value = value.snapshot
    disconnected.value = false
  }
  function apply(event: NativeEvent) {
    const state = snapshot.value
    if (!state || event.sessionId !== sessionId) return false
    if (event.sequence <= state.sequence) return true
    // Beim Start in einem anderen Fenster liefert nur der Snapshot auch die Eingabe.
    if (event.kind === 'started') return false
    const next = applyNativeEvent(state, event)
    if ('reason' in next) return false
    stream.append(event)
    snapshot.value = next
    return true
  }
  async function replay(after: number) {
    const result = await api.native.replay({ sessionId, after })
    if (disposed || 'reason' in result) return false
    if ('snapshot' in result.value) reset(result.value)
    else if (!result.value.events.every(apply)) return false
    return revision() > after
  }
  async function reload() {
    const result = await api.native.snapshot(sessionId)
    if ('reason' in result || disposed) return false
    reset(result.value)
    return true
  }
  const revision = () => snapshot.value?.sequence ?? 0
  async function drain() {
    // Ein Start zwischen Anmeldung und Snapshot braucht die Eingabe aus dem neueren Stand.
    while (!disposed && backlog.length) {
      const index = backlog.findIndex((event) => !apply(event))
      if (index < 0) {
        backlog.length = 0
        return true
      }
      backlog.splice(0, index)
      const before = revision()
      if (!(await reload()) || revision() <= before) return false
    }
    return true
  }
  async function sync(after?: number) {
    if (loading || disposed) return
    loading = true
    try {
      const loaded = (after !== undefined && (await replay(after))) || (await reload())
      disconnected.value = !loaded || !(await drain())
    } catch {
      disconnected.value = true
    } finally {
      loading = false
    }
  }
  const off = api.native.onUpdated(sessionId, (event) => {
    if (!loading && apply(event)) return
    backlog.push(event)
    void sync(snapshot.value?.sequence)
  })
  const stopStatus = api.native.onResynced(sessionId, (state) => {
    if (!disposed && state.sequence >= revision()) snapshot.value = state
  })
  onScopeDispose(() => {
    stopStatus()
    disposed = true
    off()
    store.unsubscribe(sessionId)
  })
  void sync()
  return { ...stream, snapshot, reset, disconnected, sync }
}

export function useNativeChat(sessionId: SessionId) {
  const feed = useConversation(sessionId)
  const { snapshot } = feed
  const store = useNativeChatStore()
  const draft = store.draftFor(sessionId)
  const capabilities = shallowRef<NativeCapabilities>()
  const contextProblem = ref<ReturnType<typeof contextFailure>>()
  const profileRefused = ref(false)
  const busy = ref(false)
  const refused = ref(false)
  const reason = ref<NativeReason>()
  const status = computed(() => snapshot.value && nativeStatus(snapshot.value))
  const disconnected = computed(() => feed.disconnected.value || !!feed.error.value)
  const canSend = computed(
    () =>
      status.value === 'free' &&
      !busy.value &&
      !disconnected.value &&
      !!draft.text.trim() &&
      !!draft.options &&
      !!capabilities.value
  )

  async function loadOptions() {
    const state = snapshot.value
    if (!state) return
    try {
      const result = await api.native.capabilities(state.providerId)
      if ('reason' in result) {
        refused.value = true
        return
      }
      const options = nextOptions(result.value, draft.options)
      if (!options) {
        refused.value = true
        return
      }
      capabilities.value = result.value
      draft.options = options
    } catch {
      refused.value = true
    }
  }
  watch(snapshot, () => void loadOptions(), { once: true })

  function rejected(cause: NativeReason, requested: NonNullable<typeof draft.options>) {
    reason.value = cause
    refused.value = true
    const confirmed = snapshot.value?.lastRun?.config.profile ?? 'read-only'
    contextProblem.value = draft.references.length ? contextFailure(cause) : undefined
    profileRefused.value =
      !contextProblem.value && (requested.profile === 'approval' || requested.profile !== confirmed)
    if (profileRefused.value && draft.options === requested) requested.profile = confirmed
  }
  function submitted(text: string, quote: string) {
    if (draft.text === text) draft.text = ''
    if (draft.quote === quote) draft.quote = ''
  }
  async function submit() {
    if (!canSend.value || !draft.options) return
    busy.value = true
    const { text, quote, options } = draft
    const references = [...draft.references]
    const files = [...draft.attachments]
    try {
      const contents = await readAttachments(files)
      if ('reason' in contents) return rejected(contents.reason, options)
      const result = await store.start({
        ...(files.length ? { attachments: contents.value } : {}),
        sessionId,
        commandId: crypto.randomUUID(),
        prompt: text,
        options: { ...options },
        references: [
          ...references.map((item) => ({ ...item })),
          ...(quote ? [{ kind: 'quote' as const, text: quote }] : [])
        ]
      })
      if ('reason' in result) return rejected(result.reason, options)
      reason.value = undefined
      refused.value = false
      draft.attachments = draft.attachments.filter((file) => !files.includes(file))
      draft.references = draft.references.filter((item) => !references.includes(item))
      feed.reset(result.value)
      submitted(text, quote)
    } catch {
      feed.disconnected.value = true
    } finally {
      busy.value = false
    }
  }
  async function resume() {
    if (busy.value || status.value !== 'ended') return
    busy.value = true
    try {
      const result = await store.resume(sessionId)
      reason.value = 'reason' in result ? result.reason : undefined
      refused.value = 'reason' in result
      if ('value' in result) {
        feed.reset(result.value)
        await loadOptions()
      }
    } catch {
      feed.disconnected.value = true
    } finally {
      busy.value = false
    }
  }
  async function interrupt() {
    const state = snapshot.value
    if (state?.phase !== 'active' || busy.value) return
    busy.value = true
    try {
      refused.value = 'reason' in (await store.interrupt(state))
    } catch {
      feed.disconnected.value = true
    } finally {
      busy.value = false
    }
  }
  async function retry() {
    reason.value = undefined
    refused.value = false
    await feed.sync()
    await loadOptions()
  }
  return {
    snapshot,
    draft,
    capabilities,
    profileRefused,
    reason,
    contextProblem,
    status,
    rows: feed.rows,
    texts: feed.texts,
    disconnected,
    refused,
    canSend,
    busy,
    submit,
    resume,
    interrupt,
    retry
  }
}
