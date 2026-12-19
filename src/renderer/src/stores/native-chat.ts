import { defineStore } from 'pinia'
import { reactive } from 'vue'
import type { EntryPath, SessionId } from '../../../shared/brands'
import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeDraftWrite } from '../../../shared/sessions/native-draft'
import type { NativeSteer } from '../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { api } from '../app/api'
import { newDraft, type Draft } from '../sessions/native-queue'
import { useWorkContextSessionsStore } from './work-context-sessions'
export type { Draft, ReviewSource, PendingReview } from '../sessions/native-queue'

export const useNativeChatStore = defineStore('native-chat', () => {
  const drafts = reactive(new Map<SessionId, Draft>())
  function draftFor(id: SessionId): Draft {
    if (!drafts.has(id)) drafts.set(id, newDraft())
    return drafts.get(id)!
  }
  function existing(id: SessionId) {
    return drafts.get(id)
  }
  const contexts = useWorkContextSessionsStore()
  /** Ein angehängter, unveränderter Grundkontext geht einmalig mit (M15, Ticket 58). */
  function start(input: NativeDraft) {
    return contexts.send(input, (ready) => api.native.start(ready))
  }
  function resume(id: SessionId) {
    return api.native.resume(id)
  }
  function saveDraft(input: NativeDraftWrite) {
    return api.native.saveDraft(input)
  }
  function steer(input: NativeSteer) {
    return api.native.steer(input)
  }
  function interrupt({ sessionId, runId }: Extract<NativeSnapshot, { phase: 'active' }>) {
    return api.native.interrupt({ sessionId, runId })
  }
  function unsubscribe(id: SessionId) {
    api.native.unsubscribe(id)
  }
  function saveAnswer(path: EntryPath, text: string) {
    return api.preview.save({ path, text, expectedHash: null, overwrite: false })
  }
  function discardDraft(id: SessionId) {
    drafts.delete(id)
  }
  return {
    mailCommand: api.native.mailCommand,
    verifyPreview: api.native.verifyPreview,
    /** Ein ausdrücklicher Auftrag zur nativen Verdichtung (Ticket 71); die Antwort ist das Protokoll. */
    compact: api.native.compact,
    compactAgain: api.native.compactAgain,
    compactionDone: api.native.compactionDone,
    saveHistory: api.native.saveHistory,
    saveDraft,
    steer,
    draftFor,
    existing,
    discardDraft,
    start,
    resume,
    interrupt,
    unsubscribe,
    saveAnswer
  }
})
