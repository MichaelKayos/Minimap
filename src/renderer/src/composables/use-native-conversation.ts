/**
 * Das Gespräch einer nativen Session im Renderer: Momentaufnahme, Strom, Wiederaufnahme nach Verbindungsverlust und die
 * Erlaubnisse „für diese Session“ (G15). Aus `use-native-chat.ts` herausgelöst, das den Chat darum baut.
 */
import type { InferOutput } from 'valibot'
import { onScopeDispose, ref, shallowRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { SessionId } from '../../../shared/brands'
import type { conversation } from '../../../shared/contract/native'
import { applyNativeEvent, type NativeEvent, type NativeSnapshot } from '../../../shared/sessions/native-session'
import { nextGrants, type NativeGrant } from '../../../shared/sessions/native-grants'
import { planMonitor } from '../sessions/native-plan'
import { lastTokens, tokensOf, type RunTokens } from '../sessions/native-run-tokens'
import { api } from '../app/api'
import { useNativeChatStore } from '../stores/native-chat'
import { useNativeDraft } from './use-native-draft'
import { useNativeStream } from './use-native-stream'

type Conversation = InferOutput<typeof conversation>

function unclearFirst({ history, snapshot }: Conversation) {
  if (history.length !== 1 || snapshot.phase !== 'ended') return
  const [first] = history
  // Nach einem bestätigten Start wird die Session fortgesetzt, ohne den Auftrag zu wiederholen.
  if (snapshot.lastRun) return
  const event = first?.events[0]
  return event?.kind === 'connection-lost' && event.sequence === snapshot.sequence ? first : undefined
}

export function useConversation(sessionId: SessionId, observed: (event?: NativeEvent) => void, pane?: PaneId) {
  const stream = useNativeStream()
  const store = useNativeChatStore()
  const plans = planMonitor(store.draftFor(sessionId))
  const persisted = useNativeDraft(sessionId, pane, plans.reset)
  const snapshot = shallowRef<NativeSnapshot>()
  const unconfirmed = shallowRef<Conversation['history'][number]>()
  const disconnected = ref(false)
  const observing = ref(false)
  // Nur aus dem Hauptprozess und den bestätigten Ereignissen, nie aus dem gespeicherten Verlauf (G15).
  const grants = shallowRef<readonly NativeGrant[]>([])
  // Die Tokens des letzten Laufs stehen neben dem Verlauf, nicht in ihm (ollama-integration/08, ADR 0044).
  const usage = shallowRef<RunTokens>()
  let disposed = false
  const backlog: NativeEvent[] = []
  let loading = false
  let missed = false

  function reset(value: Conversation) {
    if (disposed || value.snapshot.sessionId !== sessionId || value.snapshot.sequence < (snapshot.value?.sequence ?? 0))
      return
    if (!observing.value) {
      persisted.remember(value)
      plans.reset(value.history)
    }
    unconfirmed.value = unclearFirst(value)
    stream.reset(value.history)
    usage.value = lastTokens(value.history)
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
    if (!observing.value) {
      persisted.append(event)
      plans.append(event)
    }
    grants.value = nextGrants(grants.value, state, event)
    if (event.kind === 'usage') usage.value = tokensOf(event)
    stream.append(event)
    snapshot.value = next
    if (event.kind === 'connection-lost') void sync()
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
    grants.value = result.value.grants ?? []
    if (!observing.value) persisted.restore(result.value.draft, result.value)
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
  /** „Alles erlauben“ und „Wieder fragen“ stehen in keinem Ereignis: Meldet der Hauptprozess einen Stand, gelten seine. */
  async function readGrants() {
    const result = await api.native.snapshot(sessionId).catch(() => undefined)
    if (result && 'value' in result && !disposed) grants.value = result.value.grants ?? []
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
      if (missed) {
        missed = false
        void sync()
      }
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
    if (disposed) return
    if ('reload' in state) {
      observed()
      if (loading) missed = true
      else void sync()
      return
    }
    if ('disconnected' in state) {
      disconnected.value = true
      return
    }
    if (state.sequence >= revision()) {
      observed()
      snapshot.value = state
      void readGrants()
    }
  })
  onScopeDispose(() => {
    stopStatus()
    disposed = true
    off()
    store.unsubscribe(sessionId)
  })
  void sync()
  return { ...stream, unconfirmed, usage, snapshot, reset, disconnected, sync, persisted, observing, grants }
}
