import { defineStore } from 'pinia'
import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import type { SessionId } from '../../../shared/brands'
import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { useNativeChatStore, type Draft, type ReviewSource, type PendingReview } from './native-chat'
import { useNoticesStore } from './notices'
import { useEditingStore } from './editing'
import { useSessionPanesStore } from './session-panes'
import { useSessionsStore } from './sessions'
import { titleOf } from '../sessions/status'

function empty(draft: Draft | undefined) {
  if (!draft) return true
  return (
    !draft.review &&
    !draft.plan &&
    !draft.planning &&
    !draft.text &&
    !draft.quote &&
    !draft.attachments.length &&
    !draft.references.length &&
    !draft.collisions.length &&
    !draft.queue.items.length &&
    !draft.queue.sending
  )
}

function eligible(session: Session) {
  return (
    session.kind === 'native' &&
    session.providerId === 'codex' &&
    session.status === 'free' &&
    !session.archived &&
    !session.worktreeRemoved &&
    !session.worktree
  )
}

async function nativeTarget(id: SessionId | undefined, active: () => boolean) {
  const access = await api.native.connection('codex')
  if (access.state !== 'ready' || !active()) return
  if (!id) {
    const opened = await api.native.open('codex')
    if ('reason' in opened) return
    id = opened.value.snapshot.sessionId
  }
  const list = await api.native.list()
  if ('reason' in list) return
  const state = list.value.find((item) => item.sessionId === id)
  if (!state || state.phase !== 'free' || state.accountId !== access.accountId || state.providerId !== 'codex') return
  const current = await api.native.overview()
  const session = current.sessions.find((item) => item.id === id && eligible(item))
  if (session) return { session, sequence: state.sequence }
}

export const useMarkdownHandoffStore = defineStore('markdown-handoff', () => {
  const chats = useNativeChatStore()
  const sessions = useSessionsStore()
  const editing = useEditingStore()
  const sessionPanes = useSessionPanesStore()
  const notices = useNoticesStore()
  const targets = computed(() =>
    (sessions.sessions ?? []).filter(eligible).map((session) => ({
      id: session.id,
      title: titleOf(session),
      occupied: !!session.hasNativeDraft || !empty(chats.existing(session.id))
    }))
  )

  async function stage(
    id: SessionId | undefined,
    prompt: string,
    source: ReviewSource,
    expected: string | null,
    active: () => boolean
  ): Promise<'prepared' | 'blocked' | 'occupied'> {
    if (id && !empty(chats.existing(id))) return 'occupied'
    const result = await nativeTarget(id, active).catch(() => undefined)
    if (!result || !active()) return 'blocked'
    if (result.session.hasNativeDraft) return 'occupied'
    const draft = chats.draftFor(result.session.id)
    if (!empty(draft)) return 'occupied'
    draft.review = { ...source, expected, sequence: result.sequence, state: 'ready' }
    draft.text = prompt
    await sessionPanes.openSession(result.session)
    return 'prepared'
  }

  async function remember(review: PendingReview) {
    if (!review.notes.length) return
    const { path, source, notes, expected } = review
    const result = await editing
      .history({
        action: 'checkpoint',
        kind: 'handoff',
        path,
        text: source,
        notes: notes.map((item) => ({ ...item })),
        expected
      })
      .catch(() => undefined)
    if (!result || 'reason' in result) notices.showNotice(m().reviewHandoff.unsaved)
  }

  async function current(review: PendingReview) {
    const valid = await api.preview.reviewCurrent({ path: review.path, version: review.version })
    return (
      valid &&
      (await editing.currentReviews(review.path, review.notes)) &&
      editing.matchesReviewSource(review.path, review.source)
    )
  }

  async function recheck(id: SessionId) {
    const draft = chats.draftFor(id)
    const review = draft.review
    if (!review || review.commandId || !['restored', 'outdated'].includes(review.state)) return
    review.state = 'pending'
    const active = () => draft.review === review
    try {
      const target = await nativeTarget(id, active)
      if (!target || target.sequence !== review.sequence || !active()) return
      const source = await api.preview.reviewSource({ path: review.path, version: review.version })
      if (source === null || !active()) return
      review.source = source
      if (await current(review)) review.state = 'ready'
    } catch {
      // Bei fehlender Verbindung bleibt die lokale Kopie erhalten.
    } finally {
      if (review.state === 'pending') review.state = 'outdated'
    }
  }

  async function validate(
    review: PendingReview,
    snapshot: () => NativeSnapshot | undefined,
    persist: () => Promise<boolean>
  ) {
    if (!(await persist())) {
      delete review.commandId
      review.state = 'ready'
      return { reason: 'storage' } as const
    }
    const fresh = await current(review).catch(() => false)
    const state = snapshot()
    if (!fresh || state?.phase !== 'free' || state.providerId !== 'codex' || state.sequence !== review.sequence) {
      delete review.commandId
      review.state = 'outdated'
      return { reason: 'wrong-run' } as const
    }
    return undefined
  }

  async function send(
    input: NativeDraft,
    review: PendingReview,
    snapshot: () => NativeSnapshot | undefined,
    unchanged: () => boolean,
    persist: () => Promise<boolean>
  ) {
    const draft = chats.draftFor(input.sessionId)
    if (review.state !== 'ready') return { reason: 'busy' } as const
    review.state = 'pending'
    review.commandId = input.commandId
    const refused = await validate(review, snapshot, persist)
    if (refused) return refused
    if (draft.review !== review || draft.text !== input.prompt || !unchanged()) {
      delete review.commandId
      review.state = 'ready'
      return { reason: 'busy' } as const
    }
    const reply = await chats
      .start({ ...input, expectedSequence: review.sequence })
      .catch(() => ({ reason: 'unclear' }) as const)
    if ('reason' in reply) {
      review.state = ['unclear', 'timeout', 'connection-lost', 'invalid-result', 'storage'].includes(reply.reason)
        ? 'unclear'
        : 'ready'
      if (review.state === 'ready') delete review.commandId
      return reply
    }
    const turn = reply.value.history.find((turn) => turn.commandId === input.commandId)
    if (
      reply.value.snapshot.sessionId !== input.sessionId ||
      turn?.prompt !== input.prompt ||
      !turn.events.some((event) => event.kind === 'started' && event.sessionId === input.sessionId)
    ) {
      review.state = 'unclear'
      return { reason: 'unclear' } as const
    }
    await remember(review)
    if (draft.review === review) {
      if (draft.text === input.prompt) delete draft.review
      else review.state = 'unclear'
    }
    return reply
  }

  return { targets, stage, send, recheck }
})
