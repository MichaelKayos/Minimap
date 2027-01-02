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
import { latest } from '../util/latest'
import { isProjectStop } from '../../../shared/cli-calls/types'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useSessionsStore } from '../stores/sessions'
import { useNativeChatStore, type Draft } from '../stores/native-chat'
import { useMarkdownHandoffStore } from '../stores/markdown-handoff'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'
import { useNativeContinuationStore } from '../stores/native-continuation'
import { queueActions } from './use-native-draft'
import { useConversation } from './use-native-conversation'
import { useNativeInput, useNativeText } from './use-native-text'

export function useNativeChat(sessionId: SessionId, pane?: PaneId) {
  const store = useNativeChatStore()
  const sessions = useSessionsStore()
  const draft = store.draftFor(sessionId)
  const handoff = useMarkdownHandoffStore()
  const contexts = useWorkContextSessionsStore()
  const continuations = useNativeContinuationStore()
  const { queue } = draft
  let disposed = false
  const feed = useConversation(sessionId, observed, pane)
  const { snapshot } = feed
  const capabilities = shallowRef<NativeCapabilities>()
  const contextProblem = ref<ReturnType<typeof contextFailure> | 'workContextChanged'>()
  const profileRefused = ref(false)
  const busy = ref(false)
  const refused = ref(false)
  const reason = ref<NativeReason | 'register'>()
  const status = computed(() => snapshot.value && nativeStatus(snapshot.value))
  const disconnected = computed(() => feed.disconnected.value)
  const connected = () =>
    !disposed &&
    !feed.observing.value &&
    !disconnected.value &&
    !feed.persisted.readingConflict.value &&
    !feed.persisted.conflict.value
  // Auch eine bereits entschiedene Entwurfskollision entwertet den früheren
  // Klick und die Zustimmung zum automatischen Folgeauftrag.
  const nextSend = latest()
  watch(
    connected,
    (ready) => {
      nextSend()
      if (!ready) {
        store.takeSendOnOpen(sessionId)
        pause()
      }
    },
    { flush: 'sync' }
  )
  const { nextInput, edited, trackInput } = useNativeInput(
    draft,
    feed.observing,
    () => !disposed && store.existing(sessionId) === draft
  )
  const available = () => connected() && !busy.value && !queue.sending
  const canSend = computed(
    () =>
      status.value === 'free' &&
      available() &&
      (!draft.review || draft.review.state === 'ready') &&
      messages.canPrepare(draft, capabilities.value) &&
      !contexts.blocks(sessionId)
  )
  /** Der Stand oder die Modelle fehlen noch, oder ein Auftrag geht gerade an die Session. Im Lauf arbeitet sie schon. */
  const waits = computed(() => {
    if (feed.observing.value || disconnected.value || snapshot.value?.phase === 'active') return false
    return busy.value || queue.sending || !snapshot.value || (!capabilities.value && !refused.value)
  })
  function pause() {
    queue.waiting = null
  }
  function observed(event?: NativeEvent) {
    if (!event || disconnected.value) return pause()
    const after = messages.advanceQueue(queue, event)
    if (after) void sendQueued(after)
  }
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
    notice: feed.persisted.notice,
    choose(stored) {
      feed.persisted.choose(stored)
      // Auch bei gleichem Wortlaut ist der übernommene Entwurf eine neue Eingabe.
      if (stored && !feed.persisted.conflict.value) nextInput()
    }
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

  function rejected(cause: NativeReason, requested: NonNullable<typeof draft.options>, contextChanged: boolean) {
    reason.value = cause
    refused.value = true
    const reference = draft.references.length ? contextFailure(cause) : undefined
    contextProblem.value = contextChanged ? 'workContextChanged' : reference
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
  /** Beim Klick steht fest, ob der Auftrag einen Anhang mitnimmt. Eine verspätete
   * Sessionliste darf ihn beim Einlesen der Dateien weder anhängen noch austauschen. */
  function sendContext(review?: Draft['review']) {
    const valid = nextSend()
    return { review, ...contexts.confirmAttachment(sessionId), active: () => valid() && connected() }
  }
  async function sendMessage(
    message: ReturnType<typeof messages.capture>,
    commandId: string,
    after?: NativeDraft['after'],
    { review, current, wait, active } = sendContext()
  ) {
    const { attachments } = message
    const pending = review && { review, unchanged: messages.captureContext(draft, attachments) }
    const input = messages.createNativeInput(sessionId, commandId, message, after)
    const contents = await readAttachments(attachments)
    if ('reason' in contents) return { reason: 'invalid' } as const
    const reading = wait()
    if (reading && !(await reading)) return { reason: 'wrong-request', contextChanged: true } as const
    if (message.planAction && draft.plan?.commandId !== commandId) return { reason: 'busy' } as const
    if (!active() || status.value !== 'free') return { reason: 'busy' } as const
    if (queue.sending && !messages.queueReady(message, draft.options, !!after))
      return { reason: 'permission-required' } as const
    if (attachments.length) input.attachments = contents.value
    // Offene Wahl, geänderter oder widerrufener Anhang: auch kein Folgeauftrag ohne Prüfung (Ticket 58).
    if (!current()) return { reason: 'wrong-request', contextChanged: true } as const
    // Eine gebundene Übergabe (Ticket 70) zeigt danach Ausgang oder Sperre.
    if (!pending) return continuations.after(sessionId, () => store.start(input))
    return handoff.send(
      input,
      pending.review,
      () => snapshot.value,
      { context: current, wait, draft: () => active() && pending.unchanged() },
      feed.persisted.commit
    )
  }
  async function steer() {
    const state = snapshot.value
    if (!available() || state?.phase !== 'active' || state.pending.length || state.control) return false
    if (capabilities.value?.features.steer !== 'confirmed' || !messages.canSteer(draft)) return false
    const text = draft.text
    nextSend()
    const confirmInput = trackInput({ text })
    pause()
    busy.value = true
    try {
      const result = await store.steer({ sessionId, runId: state.runId, text })
      if ('reason' in result) {
        accountStopped(result.reason)
        return false
      }
      confirmInput()
      return true
    } catch {
      return false
    } finally {
      busy.value = false
    }
  }
  function nextQueued(automatic: boolean) {
    const item = queue.items[0]
    if (
      draft.review ||
      !item ||
      !messages.queueReady(item, draft.options, automatic) ||
      status.value !== 'free' ||
      !available()
    )
      return
    return item
  }
  function failedAttempt(commandId: string, result: { reason: NativeReason }) {
    if ('refusedCommandId' in result && result.refusedCommandId === commandId) feed.persisted.refused(commandId)
    if (queue.items[0]?.id === commandId) queue.failed = true
    accountStopped(result.reason)
  }
  async function sendQueued(after?: NativeDraft['after']) {
    const item = nextQueued(!!after)
    if (!item) return
    queue.sending = true
    busy.value = true
    try {
      const context = sendContext()
      const saving = feed.persisted.prepareStart(item)
      if (saving && (!(await saving) || queue.items[0] !== item)) return
      const commandId = item.id
      item.attempted = commandId
      queue.failed = false
      const result = await sendMessage(item, commandId, after, context)
      if ('reason' in result) return failedAttempt(commandId, result)
      // Nach einem erneuten Öffnen kann der Verlauf diesen Auftrag bereits
      // entfernt haben. Die Bestätigung gehört nie seinem Nachfolger.
      if (queue.items[0] !== item || item.id !== commandId) return
      queue.items.shift()
      if (!disconnected.value) feed.reset(result.value)
      if (context.active() && followsAlone(item.options.profile) && messages.followsAutomatically(queue.items[0]))
        queue.waiting = messages.confirmedRun(result.value, commandId, snapshot.value)
    } catch {
      if (queue.items[0]?.id === item.id) queue.failed = true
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
    const context = sendContext(draft.review)
    const message = messages.capture(draft, options)
    const confirmInput = trackInput(message)
    const commandId = crypto.randomUUID()
    if (implement || draft.planning) {
      if (!beginPlan(draft, message, commandId, implement, capabilities.value)) return
      message.planAt = snapshot.value?.sequence
      pause()
    }
    busy.value = true
    try {
      if (message.planAction && !(await planSaved(commandId, options))) return
      const result = await sendMessage(message, commandId, undefined, context)
      if ('reason' in result) return rejected(result.reason, options, 'contextChanged' in result)
      reason.value = undefined
      refused.value = false
      if (!implement && result.value.snapshot.sessionId === sessionId) confirmInput()
      if (draft.options === options && isUnattended(options.profile)) options.profile = 'read-only'
      if (!disconnected.value) feed.reset(result.value)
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
  function sameFirst(
    history: NonNullable<typeof feed.unconfirmed.value>[],
    turn: NonNullable<typeof feed.unconfirmed.value>
  ) {
    return history.length === 1 && history[0]?.commandId === turn.commandId && history[0].prompt === turn.prompt
  }
  const resume = async () => {
    if (status.value !== 'ended') return
    const turn = feed.unconfirmed.value
    if (!turn) return reopen((id) => store.resume(id, sessions.sessions?.find((row) => row.id === id)?.unclear))
    const context = sendContext()
    pause()
    await reopen(async (id) => {
      const restored = await store.resume(id, true)
      if ('reason' in restored) return restored
      const { snapshot: state, history } = restored.value
      if (
        !context.active() ||
        !context.current() ||
        state.phase !== 'free' ||
        state.sessionId !== id ||
        !sameFirst(history, turn)
      )
        return { reason: 'wrong-run' }
      const options = draft.options
      if (!options) return { reason: 'unsupported' }
      return store.start({
        sessionId: id,
        commandId: crypto.randomUUID(),
        expectedSequence: state.sequence,
        options: { ...options },
        prompt: turn.prompt,
        references: turn.references ?? []
      })
    })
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
      reason.value = 'register' in result ? 'register' : 'reason' in result ? result.reason : undefined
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
    /** Bis hierhin war der Verlauf im Fenster zu sehen (remote-control/294). */
    seen: (sequence: number) => store.seen(sessionId, sequence),
    edited,
    draftConflict: feed.persisted.conflict,
    observing: feed.observing,
    draft,
    capabilities,
    profileRefused,
    reason: computed(() => (reason.value === 'register' ? undefined : reason.value)),
    registerFailure: computed(() => reason.value === 'register'),
    contextProblem,
    status,
    resend: computed(() => !!feed.unconfirmed.value),
    rows: feed.rows,
    usage: feed.usage,
    disconnected,
    refused,
    canSend,
    busy,
    waits,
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
