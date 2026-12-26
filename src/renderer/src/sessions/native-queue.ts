import { planRunning, type NativePlan, type PlanAction } from '../../../shared/sessions/native-plan'
import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeEvent, NativeSnapshot } from '../../../shared/sessions/native-session'
import { followsAlone, type NativeCapabilities } from '../../../shared/sessions/native-provider'
import { emptyComposer } from './native-draft'
import { imageFile } from '../../../shared/sessions/native-context'

export interface ReviewSource {
  path: string
  source: string
  version: string
  notes: { id: string; version: string }[]
}

export interface PendingReview extends ReviewSource {
  expected: string | null
  sequence: number
  commandId?: string
  state: 'ready' | 'pending' | 'outdated' | 'unclear' | 'restored' | 'sent'
}

interface Message {
  planAction?: PlanAction
  planAt?: number | undefined
  attachments: File[]
  references: NativeDraft['references']
  text: string
  quote: string
  options: NativeDraft['options']
}

export interface Draft extends Omit<Message, 'options'> {
  mail?: import('../../../shared/sessions/native-draft').SavedDraft['mail']
  review?: PendingReview
  options?: NativeDraft['options']
  planning?: boolean
  plan?: NativePlan | undefined
  collisions: File[]
  queue: {
    items: (Message & { id: string })[]
    waiting: string | null
    sending: boolean
    failed: boolean
  }
}

/**
 * Ein Gesprächsbeitrag nur aus Text (native-agent-sessions/47: Rückfrage, Bitte um Darstellung): ohne Zitat,
 * Anhänge und Bezüge, immer nur lesend und ohne Shell. So vergibt er nie Rechte, auch nicht mit Enter.
 */
export function textMessage(text: string, options: NativeDraft['options']): Message {
  const { shell: _shell, ...rest } = options
  return { text, quote: '', attachments: [], references: [], options: { ...rest, profile: 'read-only' } }
}

export function newDraft(): Draft {
  return {
    text: '',
    quote: '',
    attachments: [],
    collisions: [],
    references: [],
    queue: { items: [], waiting: null, sending: false, failed: false }
  }
}

export function missingAttachments({ references, attachments }: Pick<Message, 'references' | 'attachments'>) {
  const present = new Set(attachments.map((file) => file.name))
  return references.some((ref) => ref.kind === 'attachment' && !present.has(ref.name))
}
export function requiresChoice(item: Message, current: Draft['options']) {
  if (item.options.profile === 'read-only') return false
  return (
    current?.profile !== 'approval' || item.options.profile !== 'approval' || (!!item.options.shell && !current.shell)
  )
}
export function confirmedRun(
  value: { snapshot: NativeSnapshot; history: { commandId: string }[] },
  commandId: string,
  latest: NativeSnapshot | undefined
) {
  const state = value.snapshot
  if (state !== latest || state.phase !== 'active' || state.control) return null
  return value.history.at(-1)?.commandId === commandId ? state.runId : null
}

export function queueReady(item: Message, current: Draft['options'], automatic = false) {
  if (missingAttachments(item) || requiresChoice(item, current)) return false
  return !automatic || followsAlone(item.options.profile)
}
export function canSteer(draft: Draft) {
  return (
    !draft.mail &&
    !draft.review &&
    !!draft.text.trim() &&
    !draft.references.length &&
    !draft.quote &&
    !draft.collisions.length &&
    !draft.attachments.length
  )
}
export function canPrepare(draft: Draft, capabilities?: NativeCapabilities) {
  if (draft.mail) return false
  if (!draft.text.trim() || draft.collisions.length || !draft.options || !capabilities) return false
  if (missingAttachments(draft)) return false
  return (
    !draft.attachments.some((file) => imageFile.test(file.name)) ||
    !!capabilities.models.find((model) => model.id === draft.options?.model)?.images
  )
}

export function capture(draft: Draft, options: Message['options']): Message {
  return {
    text: draft.text,
    quote: draft.quote,
    attachments: [...draft.attachments],
    references: [...draft.references],
    options: { ...options }
  }
}

/** Vor dem ersten asynchronen Lesen festhalten. Gleichnamige Dateien können anderen Inhalt haben. */
export function captureContext(draft: Draft, files: File[]) {
  const context = () => JSON.stringify([draft.quote, draft.references, draft.options])
  const initial = context()
  return () =>
    !draft.collisions.length &&
    draft.attachments.length === files.length &&
    files.every((file, i) => file === draft.attachments[i]) &&
    context() === initial
}

export function createNativeInput(
  sessionId: NativeDraft['sessionId'],
  commandId: string,
  message: Message,
  after?: NativeDraft['after']
): NativeDraft {
  const { text, quote, options, references } = message
  return {
    ...(message.planAction ? { planAction: message.planAction, planAt: message.planAt } : {}),
    ...(after ? { after } : {}),
    sessionId,
    commandId,
    prompt: text,
    options: { ...options },
    references: [
      ...references.map((item) => ({ ...item })),
      ...(quote ? [{ kind: 'quote' as const, text: quote }] : [])
    ]
  }
}
export function consume(draft: Draft, message: Message) {
  if (draft.text === message.text) draft.text = ''
  if (draft.quote === message.quote) draft.quote = ''
  draft.attachments = draft.attachments.filter((file) => !message.attachments.includes(file))
  draft.references = draft.references.filter((item) => !message.references.includes(item))
}

export function enqueue(draft: Draft, state: NativeSnapshot) {
  if (
    draft.review ||
    state.phase !== 'active' ||
    !draft.options ||
    draft.options.profile === 'workspace' ||
    draft.queue.items.length >= 50
  )
    return
  const { queue } = draft
  const message = capture(draft, draft.options)
  if (
    !planRunning(draft.plan) &&
    !queue.items.length &&
    !state.control &&
    followsAlone(message.options.profile) &&
    followsAlone(state.config.profile)
  )
    queue.waiting = state.runId
  queue.items.push({ ...message, id: crypto.randomUUID() })
  consume(draft, message)
}

export function moveQueued({ queue }: Draft, index: number, delta: 1 | -1) {
  const target = index + delta
  const item = queue.items[index]
  if (queue.sending || !item || !queue.items[target]) return
  queue.waiting = null
  queue.items.splice(index, 1)
  queue.items.splice(target, 0, item)
}
export function recoverQueued(draft: Draft, index: number) {
  const item = draft.queue.items[index]
  if (!item || draft.queue.sending || !emptyComposer(draft)) return
  draft.queue.waiting = null
  removeQueued(draft, index)
  draft.text = item.text
  draft.quote = item.quote
  draft.references = item.references
  draft.attachments = item.attachments
  draft.options = { model: item.options.model, effort: item.options.effort, profile: 'read-only' }
}
export function removeQueued({ queue }: Draft, index: number) {
  if (queue.sending) return
  queue.items.splice(index, 1)
  if (index === 0) queue.failed = false
  const [first] = queue.items
  if (!first || !followsAlone(first.options.profile)) queue.waiting = null
}

function progress(event: NativeEvent) {
  // Eine Rückfrage und ihre Antwort gehören zum Lauf; ein Nein hält an, damit nichts darauf aufbaut.
  if (event.kind === 'resolved') return event.decision !== 'deny' && event.decision !== 'unknown'
  if (event.kind === 'unknown-message') return !event.interactive
  if (event.kind === 'tool') return ['running', 'completed'].includes(event.tool.status) && !event.tool.exitCode
  // Eine Verdichtung im Lauf ist Fortschritt wie eine Messung, kein Ende (Ticket 71); ebenso Überlegung und Verbrauch.
  return (
    event.kind === 'requested' ||
    event.kind === 'text-delta' ||
    event.kind === 'reasoning' ||
    event.kind === 'usage' ||
    event.kind === 'block' ||
    event.kind === 'context-usage' ||
    event.kind === 'compacted'
  )
}

/** Nur lückenlos und live beobachtete Abschlüsse können den nächsten Auftrag auslösen. */
export function advanceQueue(queue: Draft['queue'], event: NativeEvent): NativeDraft['after'] {
  if (!queue.waiting) return
  if (event.kind === 'completed' && event.runId === queue.waiting) {
    queue.waiting = null
    return { runId: event.runId, sequence: event.sequence }
  }
  if (!progress(event)) queue.waiting = null
}
