import { computed, onScopeDispose, provide, ref, shallowRef, watch } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { SessionId } from '../../../shared/brands'
import type { NativeDraft } from '../../../shared/contract/native'
import { nativeStatus, type NativeEvent } from '../../../shared/sessions/native-session'
import { isUnattended, type NativeReason } from '../../../shared/sessions/native-values'
import { followsAlone, type NativeCapabilities } from '../../../shared/sessions/native-provider'
import { contextFailure, readAttachments } from '../sessions/native-references'
import { firstOptions, nextOptions } from '../sessions/native-options'
import * as messages from '../sessions/native-queue'
import { beginPlan, rejectPlan } from '../sessions/native-plan'
import { api } from '../app/api'
import { accountAllowed } from '../../../shared/accounts/instance'
import { isProjectStop } from '../../../shared/cli-calls/types'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useNativeChatStore, type Draft } from '../stores/native-chat'
import { useMarkdownHandoffStore } from '../stores/markdown-handoff'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'
import { useNativeContinuationStore } from '../stores/native-continuation'
import { queueActions } from './use-native-draft'
import { useConversation } from './use-native-conversation'
import { useNativeText } from './use-native-text'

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
  const disconnected = computed(() => feed.disconnected.value)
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
        if (isProjectStop(result.reason)) reason.value = result.reason
        refused.value = true
        return
      }
      const current = state.phase === 'active' ? state.config : state.lastRun?.config
      // Ein Chat behält, womit er zuletzt lief; ohne Einzelfreigabe galt das nur für den einen Auftrag.
      const previous = draft.options ?? current
      const options = previous ? nextOptions(result.value, previous) : firstOptions(result.value)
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
  /** Gründe am Konto stehen auch bei Zwischenruf und Warteschlange da, samt Knopf (mehrere-konten/19, 20). */
  function accountStopped(cause: NativeReason) {
    if (!isProjectStop(cause) && cause !== 'wrong-account') return
    reason.value = cause
    refused.value = true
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
      if ('reason' in result) {
        accountStopped(result.reason)
        return false
      }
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
        accountStopped(result.reason)
        return
      }
      queue.items.shift()
      feed.reset(result.value)
      const [upcoming] = queue.items
      if (!disposed && followsAlone(item.options.profile) && upcoming && followsAlone(upcoming.options.profile))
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
  // Rückfrage und Bitte um Darstellung (native-agent-sessions/47): nur Text, nur lesend, nur bei freier Session.
  const free = () => available() && status.value === 'free'
  const sendText = useNativeText({ draft, free, busy, sendMessage, feed })
  const resume = async () => {
    if (status.value === 'ended') await reopen(store.resume)
  }
  /** Der Klick des Nutzers nach einer geänderten Anmeldung (mehrere-konten/20); der Entwurf bleibt und geht nicht mit. */
  const acceptLogin = () => {
    pause()
    return reopen(store.acceptLogin)
  }
  async function reopen(request: typeof store.resume) {
    if (feed.observing.value || busy.value) return
    busy.value = true
    try {
      const result = await request(sessionId)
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
  // Ist das Konto wieder an, geht es ohne weiteren Klick weiter (mehrere-konten/19).
  const settings = useProviderSettingsStore()
  watch(
    () => !!snapshot.value && accountAllowed(settings.current, snapshot.value.providerId),
    (on) => void (on && isProjectStop(reason.value) && retry())
  )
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
    usage: feed.usage,
    disconnected,
    refused,
    canSend,
    busy,
    grants: feed.grants,
    submit: () => submit(),
    implement: () => submit(true),
    sendText,
    resume,
    acceptLogin,
    interrupt,
    retry
  }
}
