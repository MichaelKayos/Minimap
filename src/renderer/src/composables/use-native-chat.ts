import type { InferOutput } from 'valibot'
import { computed, onScopeDispose, provide, ref, shallowRef, watch } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { SessionId } from '../../../shared/brands'
import type { conversation, NativeDraft } from '../../../shared/contract/native'
import {
  applyNativeEvent,
  nativeStatus,
  type NativeEvent,
  type NativeSnapshot
} from '../../../shared/sessions/native-session'
import { isUnattended, type NativeReason } from '../../../shared/sessions/native-values'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { contextFailure, readAttachments } from '../sessions/native-references'
import { nextOptions } from '../sessions/native-options'
import * as messages from '../sessions/native-queue'
import { planMonitor, beginPlan, rejectPlan } from '../sessions/native-plan'
import { api } from '../app/api'
import { useNativeChatStore, type Draft } from '../stores/native-chat'
import { useMarkdownHandoffStore } from '../stores/markdown-handoff'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'
import { useNativeContinuationStore } from '../stores/native-continuation'
import { useNativeDraft, queueActions } from './use-native-draft'
import { useNativeStream } from './use-native-stream'

type Conversation = InferOutput<typeof conversation>

function useConversation(sessionId: SessionId, observed: (event?: NativeEvent) => void, pane?: PaneId) {
  const persisted = useNativeDraft(sessionId, pane)
  const stream = useNativeStream(sessionId)
  const store = useNativeChatStore()
  const plans = planMonitor(store.draftFor(sessionId))
  const snapshot = shallowRef<NativeSnapshot>()
  const disconnected = ref(false)
  const observing = ref(false)
  let disposed = false
  const backlog: NativeEvent[] = []
  let loading = false

  function reset(value: Conversation) {
    if (disposed || value.snapshot.sessionId !== sessionId || value.snapshot.sequence < (snapshot.value?.sequence ?? 0))
      return
    if (!observing.value) plans.reset(value.history)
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
    if (!observing.value) plans.append(event)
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
    observing.value = !!result.value.observing
    if (!observing.value) persisted.restore(result.value.draft, result.value.history)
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
    const before = revision()
    if (!loading && apply(event)) {
      if (event.sequence > before) observed(event)
      return
    }
    observed()
    backlog.push(event)
    void sync(snapshot.value?.sequence)
  })
  const stopStatus = api.native.onResynced(sessionId, (state) => {
    if (!disposed && state.sequence >= revision()) {
      observed()
      snapshot.value = state
    }
  })
  onScopeDispose(() => {
    stopStatus()
    disposed = true
    off()
    store.unsubscribe(sessionId)
  })
  void sync()
  return { ...stream, snapshot, reset, disconnected, sync, persisted, observing }
}

export function useNativeChat(sessionId: SessionId, pane?: PaneId) {
  const store = useNativeChatStore()
  const draft = store.draftFor(sessionId)
  const handoff = useMarkdownHandoffStore()
  const contexts = useWorkContextSessionsStore()
  const continuations = useNativeContinuationStore()
  const { queue } = draft
  let disposed = false
  const feed = useConversation(sessionId, observed, pane)
  const { snapshot } = feed
  const capabilities = shallowRef<NativeCapabilities>()
  const contextProblem = ref<ReturnType<typeof contextFailure>>()
  const profileRefused = ref(false)
  const busy = ref(false)
  const refused = ref(false)
  const reason = ref<NativeReason>()
  const status = computed(() => snapshot.value && nativeStatus(snapshot.value))
  const disconnected = computed(() => feed.disconnected.value || !!feed.error.value)
  const available = () =>
    !disposed &&
    !feed.observing.value &&
    !busy.value &&
    !queue.sending &&
    !disconnected.value &&
    !feed.persisted.conflict.value
  const canSend = computed(
    () =>
      status.value === 'free' &&
      available() &&
      (!draft.review || draft.review.state === 'ready') &&
      messages.canPrepare(draft, capabilities.value) &&
      !contexts.blocks(sessionId)
  )
  function pause() {
    queue.waiting = null
  }
  function observed(event?: NativeEvent) {
    if (!event || disconnected.value) return pause()
    const after = messages.advanceQueue(queue, event)
    if (after) void sendQueued(after)
  }
  watch(
    disconnected,
    (lost) => {
      if (lost) pause()
    },
    { flush: 'sync' }
  )
  onScopeDispose(() => {
    disposed = true
    pause()
  })
  provide(queueActions, {
    send: () => void sendQueued(),
    steer,
    available,
    unsaved: () => feed.persisted.unsaved.value,
    retryDraft: feed.persisted.commit,
    conflict: () => !!feed.persisted.conflict.value,
    choose: feed.persisted.choose
  })

  async function loadOptions() {
    const state = snapshot.value
    if (!state || feed.observing.value) return
    try {
      const result = await api.native.capabilities(state.providerId)
      if ('reason' in result) {
        refused.value = true
        return
      }
      const current = state.phase === 'active' ? state.config : state.lastRun?.config
      const options = nextOptions(
        result.value,
        draft.options ?? (current && { model: current.model, effort: current.effort, profile: 'read-only' })
      )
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
    contextProblem.value = draft.references.length ? contextFailure(cause) : undefined
    profileRefused.value =
      !contextProblem.value &&
      requested.profile !== 'read-only' &&
      (cause === 'permission-required' || cause === 'unsupported')
    if (profileRefused.value && draft.options === requested) {
      requested.profile = 'read-only'
      delete requested.shell
    }
  }
  async function sendMessage(
    message: ReturnType<typeof messages.capture>,
    commandId: string,
    after?: NativeDraft['after'],
    review?: Draft['review']
  ) {
    const { attachments } = message
    const pending = review && { review, unchanged: messages.captureContext(draft, attachments) }
    const input = messages.createNativeInput(sessionId, commandId, message, after)
    const contents = await readAttachments(attachments)
    if ('reason' in contents) return { reason: 'invalid' } as const
    if (message.planAction && draft.plan?.commandId !== commandId) return { reason: 'busy' } as const
    if (disposed || feed.observing.value || disconnected.value || status.value !== 'free')
      return { reason: 'busy' } as const
    if (queue.sending && !messages.queueReady(message, draft.options, !!after))
      return { reason: 'permission-required' } as const
    if (attachments.length) input.attachments = contents.value
    // Offene Wahl, geänderter oder widerrufener Anhang: auch kein Folgeauftrag ohne Prüfung (Ticket 58).
    if (contexts.blocks(sessionId)) return { reason: 'permission-required' } as const
    // Eine gebundene Übergabe (Ticket 70) zeigt danach Ausgang oder Sperre.
    if (!pending) return continuations.after(sessionId, () => store.start(input))
    return handoff.send(
      input,
      pending.review,
      () => snapshot.value,
      () =>
        !disposed &&
        !feed.observing.value &&
        !disconnected.value &&
        !feed.persisted.conflict.value &&
        pending.unchanged(),
      feed.persisted.commit
    )
  }
  async function steer() {
    const state = snapshot.value
    if (!available() || state?.phase !== 'active' || state.pending.length || state.control) return false
    if (capabilities.value?.features.steer !== 'confirmed' || !messages.canSteer(draft)) return false
    const text = draft.text
    pause()
    busy.value = true
    try {
      const result = await store.steer({ sessionId, runId: state.runId, text })
      if ('reason' in result) return false
      if (draft.text === text) draft.text = ''
      return true
    } catch {
      return false
    } finally {
      busy.value = false
    }
  }
  async function sendQueued(after?: NativeDraft['after']) {
    const item = queue.items[0]
    if (
      draft.review ||
      !item ||
      !messages.queueReady(item, draft.options, !!after) ||
      status.value !== 'free' ||
      !available()
    )
      return
    // Erst ein ausdrücklich wiederholter, unbestätigter Start erhält eine neue ID.
    if (queue.failed) item.id = crypto.randomUUID()
    const commandId = item.id
    queue.sending = true
    busy.value = true
    queue.failed = false
    try {
      const result = await sendMessage(item, commandId, after)
      if ('reason' in result) {
        queue.failed = true
        return
      }
      queue.items.shift()
      feed.reset(result.value)
      if (!disposed && item.options.profile === 'read-only' && queue.items[0]?.options.profile === 'read-only')
        queue.waiting = messages.confirmedRun(result.value, commandId, snapshot.value)
    } catch {
      queue.failed = true
      feed.disconnected.value = true
    } finally {
      queue.sending = false
      busy.value = false
    }
  }
  async function planSaved(id: string, options: NativeDraft['options']) {
    const saved = await feed.persisted.commit()
    return saved && draft.plan?.commandId === id && options === draft.options
  }
  function submissionOptions(implement: boolean) {
    if (!draft.options || !available() || status.value !== 'free' || (!implement && !canSend.value)) return
    if (draft.review && (implement || draft.planning)) return
    return draft.options
  }
  async function submit(implement = false) {
    const options = submissionOptions(implement)
    if (!options) return
    const message = messages.capture(draft, options)
    const commandId = crypto.randomUUID()
    if (implement || draft.planning) {
      if (!beginPlan(draft, message, commandId, implement, capabilities.value)) return
      message.planAt = snapshot.value?.sequence
      pause()
    }
    busy.value = true
    try {
      if (message.planAction && !(await planSaved(commandId, options))) return
      const result = await sendMessage(message, commandId, undefined, draft.review)
      if ('reason' in result) return rejected(result.reason, options)
      reason.value = undefined
      refused.value = false
      if (!implement) messages.consume(draft, message)
      if (draft.options === options && isUnattended(options.profile)) options.profile = 'read-only'
      feed.reset(result.value)
    } catch {
      feed.disconnected.value = true
    } finally {
      if (snapshot.value?.phase !== 'active') rejectPlan(draft.plan, commandId)
      busy.value = false
    }
  }
  async function resume() {
    if (feed.observing.value || busy.value || status.value !== 'ended') return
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
    if (feed.observing.value || state?.phase !== 'active' || busy.value) return
    pause()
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
    pause()
    reason.value = undefined
    refused.value = false
    await feed.sync()
    await loadOptions()
  }
  return {
    snapshot,
    draftConflict: feed.persisted.conflict,
    observing: feed.observing,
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
    submit: () => submit(),
    implement: () => submit(true),
    resume,
    interrupt,
    retry
  }
}
