import { onScopeDispose, ref, shallowRef, watch, type InjectionKey } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { useEditingStore } from '../stores/editing'
import { useLeaveGuardsStore } from '../stores/leave-guards'
import { m } from './use-i18n'
import type { SessionId } from '../../../shared/brands'
import type { SavedDraft } from '../../../shared/sessions/native-draft'
import { useDomEvent } from './use-dom-event'
import { api } from '../app/api'
import { useNativeChatStore } from '../stores/native-chat'
import { draftContent, restoreDraft, restoreComposer, snapshotDraft } from '../sessions/native-draft'

// Die Oberfläche wartet mit dem Schreiben auf den ersten Stand dieser Session.
// Ein zweites Fenster darf einen inzwischen weitergeschriebenen Entwurf nicht überschreiben.
export function useNativeDraft(sessionId: SessionId, pane?: PaneId) {
  const store = useNativeChatStore()
  const draft = store.draftFor(sessionId)
  const unsaved = ref(false)
  const conflict = shallowRef<SavedDraft>()
  const editing = useEditingStore()
  let discarded: string | undefined
  const content = () => draftContent(snapshotDraft(draft))
  // Ein aus Markdown vorbereiteter Auftrag liegt bereits vor dem Mounten im Store,
  // ist aber erst nach der ersten bestätigten Sicherung dauerhaft.
  let saved = draft.review ? undefined : draftContent(snapshotDraft(draft))
  let ready = false
  let dirty = false
  let saving: Promise<void> | undefined
  let disposed = false
  let revision: string | null = null
  const accepted = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush(): Promise<void> | undefined {
    if (saving) return saving
    if (!dirty || !ready || conflict.value) return
    saving = writeDraft().finally(() => {
      saving = undefined
      if (dirty) void flush()
    })
    return saving
  }
  async function commit() {
    if (!ready || disposed || conflict.value) return false
    schedule()
    await flush()
    while (saving) await saving
    return !disposed && !unsaved.value && !conflict.value && content() === saved
  }
  async function writeDraft() {
    clearTimeout(timer)
    dirty = false
    const data = { ...snapshotDraft(draft), revision: crypto.randomUUID() }
    try {
      const result = await store.saveDraft({ sessionId, previous: revision, draft: data })
      unsaved.value = 'reason' in result
      if ('reason' in result) {
        if (result.reason === 'busy' && !disposed) await refreshConflict()
      } else {
        revision = data.revision
        saved = draftContent(data)
      }
    } catch {
      unsaved.value = true
    }
  }
  async function refreshConflict() {
    const result = await api.native.snapshot(sessionId)
    if ('reason' in result || result.value.observing || disposed) return
    const stored = result.value.draft
    if (!stored || stored.revision === revision) return
    revision = stored.revision
    saved = draftContent(stored)
    conflict.value = stored
  }
  function restore(
    data: SavedDraft | undefined,
    history: { commandId: string; prompt: string; events: { kind: string }[] }[]
  ) {
    if (ready || disposed) return
    if (data) {
      const sent = new Set(history.map((item) => item.commandId))
      for (const turn of history)
        if (turn.prompt === data.text && turn.events.some((e) => e.kind === 'started')) accepted.add(turn.commandId)
      saved = draftContent({ ...data, items: data.items.filter((item) => !sent.has(item.id)) })
      if (restoreDraft(draft, data, sent, accepted)) conflict.value = data
    }
    revision = data?.revision ?? null
    ready = true
    schedule()
  }
  function choose(useStored: boolean) {
    if (!conflict.value) return
    if (useStored) {
      unsaved.value = false
      delete draft.review
      restoreComposer(draft, conflict.value, accepted)
    }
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
  } else onScopeDispose(editing.addLeaveCheck(confirmLeave))

  function schedule() {
    discarded = undefined
    dirty = !!saving || draftContent(snapshotDraft(draft)) !== saved
    if (!dirty && !conflict.value) unsaved.value = false
    clearTimeout(timer)
    if (dirty && ready && !conflict.value) timer = setTimeout(() => void flush(), 180)
  }
  watch(() => snapshotDraft(draft), schedule)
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
  return { restore, unsaved, conflict, choose, commit }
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
  choose: (stored: boolean) => void
}> = Symbol()
