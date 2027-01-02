import { computed, onScopeDispose, ref, shallowReactive, shallowRef, watch, type InjectionKey } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { useEditingStore } from '../stores/editing'
import { useLeaveGuardsStore } from '../stores/leave-guards'
import { m } from './use-i18n'
import type { SessionId } from '../../../shared/brands'
import type { InferOutput } from 'valibot'
import type { conversation } from '../../../shared/contract/native'
import type { SavedDraft } from '../../../shared/sessions/native-draft'
import type { NativeEvent } from '../../../shared/sessions/native-session'
import { planRunning } from '../../../shared/sessions/native-plan'
import { useDomEvent } from './use-dom-event'
import { api } from '../app/api'
import { useNativeChatStore } from '../stores/native-chat'
import { replaceAttempt } from '../sessions/native-queue'
import { directEdit, editedId, includeReplaced, manualStart, savingEdits } from '../sessions/native-queue-edits'
import {
  currentAttempts,
  currentContent,
  keepNarrower,
  localOrder,
  mergeWaiting,
  separateRecovery,
  restoreDraft,
  restoreComposer,
  restorePlan,
  savedChoice,
  savedContent,
  versionOf,
  withAccess,
  type QueueNotice
} from '../sessions/native-draft'
import { readInTime } from '../util/timer'

const CONFLICT_WAIT_MS = 10_000
type Conversation = InferOutput<typeof conversation>
type History = Conversation['history']

// Die Oberfläche wartet mit dem Schreiben auf den ersten Stand dieser Session.
// Ein zweites Fenster darf einen inzwischen weitergeschriebenen Entwurf nicht überschreiben.
export function useNativeDraft(sessionId: SessionId, pane: PaneId | undefined, resetPlan: (history: History) => void) {
  const store = useNativeChatStore()
  const draft = store.draftFor(sessionId)
  const unsaved = ref(false)
  const conflict = shallowRef<SavedDraft>()
  const readingConflict = ref(false)
  const editing = useEditingStore()
  let discarded: string | undefined
  const content = () => savedContent(currentContent(draft))
  // Ein aus Markdown vorbereiteter Auftrag liegt bereits vor dem Mounten im Store,
  // ist aber erst nach der ersten bestätigten Sicherung dauerhaft.
  // Ebenso, was beim letzten Mal nicht auf die Platte kam (remote-control/545).
  let saved = draft.review || draft.isChoiceUnsaved ? undefined : content()
  const choice = () => savedChoice(currentContent(draft))
  let confirmedChoice = draft.isChoiceUnsaved ? undefined : choice()
  let ready = false
  let dirty = false
  let rejected = false
  let writing: string | undefined
  let saving: Promise<void> | undefined
  let disposed = false
  let revision: string | null = null
  let previous: SavedDraft['items'] = draft.queue.confirmed?.items ?? []
  let planHistory: History = []
  let sequence = 0
  let overlap: Conversation | undefined
  const pending: NativeEvent[] = []
  const turns = shallowReactive(new Map<string, { prompt: string; provisional: boolean }>())
  const sent = computed(() => {
    const refused = new Set(draft.queue.items.map((row) => row.refusedCommandId))
    const ids = new Map<string, string>()
    for (const [id, turn] of turns) {
      if (!turn.provisional || !refused.has(id)) ids.set(id, turn.prompt)
    }
    return includeReplaced(ids)
  })
  const accepted = new Set<string>()
  const attempts = (rows: SavedDraft['items']) => currentAttempts(draft.queue, rows, sent.value)
  const waiting = computed(() => {
    if (!conflict.value) return
    const { queue } = draft
    const rows = attempts(conflict.value.items)
    const { items, recovery, unconfirmed } = separateRecovery(queue, rows, sent.value, turns, previous)
    const before = currentAttempts(queue, previous, sent.value, 'previous')
    const reserved = recovery.length + unconfirmed.length
    return { ...mergeWaiting(queue.items, before, items, sent.value, reserved), recovery, unconfirmed }
  })
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush(): Promise<void> | undefined {
    if (saving) return saving
    if (!dirty || !ready || conflict.value) return
    saving = writeDraft().finally(() => {
      saving = undefined
      writing = undefined
      if (dirty) void flush()
    })
    return saving
  }
  async function commit() {
    if (!ready || disposed || conflict.value) return false
    // Nach einer abgewiesenen Revision braucht es einen ausdrücklichen neuen Versuch.
    if (!saving) rejected = false
    schedule()
    await flush()
    while (saving) await saving
    return !disposed && !unsaved.value && !conflict.value && content() === saved
  }
  function prepareStart(item: (typeof draft.queue.items)[number]) {
    if (draft.queue.failed) return prepareRetry(item)
    // Vor der Übergabe muss die neue Kennung auch auf der Platte stehen.
    if (manualStart(item.id) && !previous.some((row) => row.id === item.id)) return commit()
    const old = item.edited && previous.find((row) => row.id === item.id)
    // Bei der Erstsicherung gibt es noch keine bestätigte Fassung. Erst ihre Antwort
    // entscheidet, mit welcher Kennung die inzwischen bearbeitete Nachricht starten kann.
    if (item.edited && !old && saving) return commit()
    if (!old || old.text === item.text) return
    const id = directEdit(item.id)
    if (!id) return commit()
    replaceAttempt(draft.queue, item.id, id)
    item.id = id
  }
  /** Vor einem ausdrücklichen neuen Versuch muss der Entwurf die neue Kennung tragen.
   * Sonst könnten nach einem Neustart alter Auftrag und neuer Verlauf nebeneinander stehen. */
  async function prepareRetry(item: (typeof draft.queue.items)[number]) {
    const old = item.id
    if (item.attempted && item.attempted !== old) return commit()
    const id = manualStart(old) ? editedId(old) : crypto.randomUUID()
    item.id = id
    const ok = await commit()
    if (ok || previous.some((row) => row.id === id)) replaceAttempt(draft.queue, old, id)
    else item.id = old
    return ok && draft.queue.items[0]?.id === id
  }
  async function writeDraft() {
    clearTimeout(timer)
    dirty = false
    const data = versionOf(draft, crypto.randomUUID())
    writing = savedContent(withAccess(data))
    const visible = data.items.slice(draft.queue.unconfirmed?.length ?? 0)
    const changes = savingEdits(draft.queue.items, previous, visible)
    try {
      const result = await store.saveDraft({ sessionId, previous: revision, draft: data })
      unsaved.value = 'reason' in result
      if ('reason' in result) {
        if (result.reason !== 'busy') return
        // Auch nach einer Rücknahme ist die frühere Fassung nicht mehr gesichert.
        saved = undefined
        rejected = true
        writing = undefined
        dirty = false
        clearTimeout(timer)
        if (!disposed) await refreshConflict()
        return
      }
      // Eine späte Antwort darf die Grundlage eines neu geöffneten Chats nicht ersetzen.
      if ((draft.queue.confirmed?.revision ?? null) === revision) rememberQueue(data)
      revision = data.revision
      previous = data.items
      saved = savedContent(withAccess(data))
      writing = saved
      confirmedChoice = savedChoice(withAccess(data))
      draft.isChoiceUnsaved = choice() !== confirmedChoice
      for (const { item, old, id } of changes) {
        if (item.id !== old) continue
        replaceAttempt(draft.queue, old, id)
        item.editorKey ??= old
        item.id = id
      }
    } catch {
      unsaved.value = true
    } finally {
      for (const { item } of changes) delete item.savingId
    }
  }
  async function refreshConflict() {
    // „busy“ bestätigt bereits eine fremde Fassung. Der alte Sendeklick darf
    // nicht zwischen dieser Antwort und dem Lesen des fremden Textes starten.
    readingConflict.value = true
    try {
      const result = await readInTime(() => api.native.snapshot(sessionId), CONFLICT_WAIT_MS)
      if (!result || 'reason' in result || result.value.observing || disposed) return
      const stored = result.value.draft
      if (!stored || stored.revision === revision) return
      // Während des Lesens kann das Abo schon einen neueren Stand geliefert haben.
      const current = overlap && overlap.snapshot.sequence >= result.value.snapshot.sequence ? overlap : result.value
      historyOf(stored, current)
      for (const event of pending) appendToPlan(event)
      // Die fremde Revision gilt erst, nachdem der Nutzer den Konflikt entschieden hat.
      conflict.value = stored
    } finally {
      overlap = undefined
      pending.length = 0
      readingConflict.value = false
    }
  }
  function rememberTurn({ commandId, prompt, events }: History[number]) {
    // Beim Wiederöffnen kann die Antwort noch zum selben Auftrag im Store unterwegs sein.
    // Eine leere Zeile belegt dann weder den Start noch die Ablehnung.
    const { queue } = draft
    const provisional = !events.length
    if (provisional && !ready && queue.sending && queue.items[0]?.id === commandId) return
    turns.set(commandId, { prompt, provisional })
  }
  function historyOf(data: SavedDraft, { snapshot, history }: Conversation) {
    sequence = snapshot.sequence
    accepted.clear()
    for (const turn of history) {
      rememberTurn(turn)
      if (turn.prompt === data.text && turn.events.some((e) => e.kind === 'started')) accepted.add(turn.commandId)
    }
    const plan = data.plan
    const turn = planRunning(plan) && history.find((row) => row.commandId === plan?.commandId)
    planHistory = turn ? [{ ...turn, events: [...turn.events] }] : []
  }
  function append(event: NativeEvent) {
    if (!conflict.value && readingConflict.value) {
      pending.push(event)
      return
    }
    if (conflict.value) appendToPlan(event)
  }
  function appendToPlan(event: NativeEvent) {
    if (event.sequence <= sequence || !planHistory[0]) return
    sequence = event.sequence
    planHistory[0].events.push(event)
  }
  function rememberQueue({ items, revision }: SavedDraft) {
    // Die Oberfläche hat diese Aufträge nur zurückgestellt, nicht entfernt.
    const unconfirmed = new Set(draft.queue.unconfirmed?.map((row) => row.id))
    draft.queue.confirmed = { items: items.filter((row) => !unconfirmed.has(row.id)), revision }
  }
  function baseline(data: SavedDraft) {
    rememberQueue(data)
    rejected = false
    revision = data.revision
    previous = data.items
    // Die Vergleichsfassung ist der gelesene Entwurf, auch wenn hier schon
    // „Verwerfen“ gewählt wurde und gerade diese Entfernung noch zu sichern ist.
    const { items, recovery, unconfirmed } = separateRecovery(draft.queue, data.items, sent.value, turns)
    const remaining = items.filter((item) => !sent.value.has(item.id))
    // Ohne gespeicherte Auswahl ist die hiesige nur eine Vorgabe.
    const { options, access } = data.options ? withAccess(data) : draft.isChoiceUnsaved ? {} : currentContent(draft)
    confirmedChoice = savedChoice({ options, access })
    saved = savedContent({ ...data, options, access, items: [...unconfirmed, ...remaining, ...recovery] })
  }
  function restore(data: SavedDraft | undefined, current: Conversation) {
    if (ready || disposed) return
    if (data) {
      historyOf(data, current)
      const { items, recovery, unconfirmed } = separateRecovery(draft.queue, attempts(data.items), sent.value, turns)
      draft.queue.unconfirmed = unconfirmed
      draft.queue.recovery = recovery
      if (restoreDraft(draft, { ...data, items }, accepted, sent.value)) conflict.value = data
      else {
        baseline(data)
        planHistory = []
      }
    }
    ready = true
    schedule()
  }
  function choose(useStored: boolean) {
    const stored = conflict.value
    const choice = waiting.value
    if (!stored || !choice?.items || draft.queue.sending) return
    const { items, recovery, unconfirmed } = choice
    const queue = draft.queue
    const ordered = useStored ? items : localOrder(queue.items, items)
    const next = ordered.map((item) => {
      if (!sent.value.has(item.id)) return item
      const id = editedId(item.id, true)
      replaceAttempt(queue, item.id, id)
      return { ...item, id }
    })
    if (queue.items[0]?.id !== next[0]?.id) queue.failed = false
    queue.items = next
    queue.waiting = null
    if (useStored) {
      delete draft.review
      restoreComposer(draft, stored, accepted, 'conflict')
    } else keepNarrower(draft, stored)
    if (useStored || (stored.plan && !draft.plan && !draft.planning && !draft.review && !draft.mail)) {
      restorePlan(draft, stored)
      resetPlan(planHistory)
    }
    // Die Entscheidung über einen alten Text überlebt eine Kollision mit einer
    // neuen Eingabe. Entfernte oder anderswo übernommene Zeilen bleiben entfernt.
    queue.recovery = recovery
    queue.unconfirmed = unconfirmed
    baseline(stored)
    planHistory = []
    conflict.value = undefined
    schedule()
  }
  function needsSave() {
    return !!saving || !!conflict.value || unsaved.value || ((ready || !!draft.review) && content() !== saved)
  }
  async function confirmLeave() {
    while (needsSave()) {
      if (await commit()) return true
      const before = content()
      const choice = await editing.ask(draftQuestion(!!conflict.value))
      if (choice === 'cancel') return false
      if (choice === 'discard' && before === content()) {
        discarded = before
        clearTimeout(timer)
        return true
      }
    }
    return true
  }
  if (pane) {
    const guards = useLeaveGuardsStore()
    guards.registerLeaveGuard(pane, confirmLeave, needsSave)
    onScopeDispose(() => guards.unregisterLeaveGuard(pane, confirmLeave))
  } else onScopeDispose(editing.addLeaveCheck(confirmLeave, needsSave))

  onScopeDispose(editing.onStay(() => (discarded = undefined)))

  /** Vorgaben des Anbieters sind keine Wahl des Nutzers: Sie allein ergeben keine neue Fassung. */
  function preset(options: NonNullable<typeof draft.options>) {
    const isSaved = content() === saved
    const isConfirmed = choice() === confirmedChoice
    draft.options = options
    if (isSaved) saved = content()
    if (isConfirmed) confirmedChoice = choice()
  }
  function schedule() {
    discarded = undefined
    // Auch nach der Lesefrist darf eine späte Startantwort die abgewiesene
    // Revision nicht erneut schreiben und damit die Bedienung wieder sperren.
    if (rejected) return
    // Zwei Schließversuche während derselben Sicherung schreiben diese nur einmal.
    dirty = content() !== (writing ?? saved)
    draft.isChoiceUnsaved = choice() !== confirmedChoice
    if (!dirty && !saving && !conflict.value) unsaved.value = false
    clearTimeout(timer)
    if (dirty && ready && !conflict.value) timer = setTimeout(() => void flush(), 180)
  }
  watch(() => currentContent(draft), schedule)
  function leave() {
    if (discarded === content()) {
      if (disposed) store.discardDraft(sessionId)
      return
    }
    schedule()
    clearTimeout(timer)
    void flush()
  }
  useDomEvent('window', 'pagehide', leave)
  onScopeDispose(() => {
    disposed = true
    leave()
  })
  function remember(value: Conversation) {
    if (conflict.value) {
      if (value.snapshot.sequence >= sequence) historyOf(conflict.value, value)
    } else if (readingConflict.value) {
      overlap = value
      pending.length = 0
    }
  }
  function refused(commandId: string) {
    // Ein noch offenes Nachlesen kann die vorläufige Zeile später erneut liefern.
    const item = draft.queue.items.find((row) => row.id === commandId)
    if (item) item.refusedCommandId = commandId
  }
  return {
    restore,
    preset,
    refused,
    prepareStart,
    remember,
    append,
    unsaved,
    conflict,
    readingConflict,
    choose,
    commit,
    notice: () => waiting.value?.notice
  }
}

function draftQuestion(conflict: boolean) {
  const text = m().nativeChat.queue
  return {
    message: text.leaveUnsaved,
    detail: conflict ? text.conflict : text.leaveDetail,
    choices: [
      ...(!conflict ? [{ id: 'retry', label: text.saveAgain }] : []),
      { id: 'cancel', label: text.returnToDraft },
      { id: 'discard', label: text.discardChanges }
    ],
    defaultId: 'cancel',
    cancelId: 'cancel'
  }
}

export const queueActions: InjectionKey<{
  send(): void
  steer(): Promise<boolean>
  available: () => boolean
  unsaved: () => boolean
  retryDraft: () => Promise<boolean>
  conflict: () => boolean
  notice: () => QueueNotice | undefined
  choose: (stored: boolean) => void
}> = Symbol()
