import { planRunning, type NativePlan, type PlanAction } from '../../../shared/sessions/native-plan'
import type { DraftAccess, SavedDraft } from '../../../shared/sessions/native-draft'
import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeEvent, NativeSnapshot } from '../../../shared/sessions/native-session'
import { followsAlone, type NativeCapabilities } from '../../../shared/sessions/native-provider'
import { emptyComposer } from './native-draft'
import { editedId, manualStart } from './native-queue-edits'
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

interface QueuedMessage extends Message {
  id: string
  attempted?: string
  refusedCommandId?: string
  edited?: boolean
  savingId?: boolean
  editorKey?: string
}

/** Eine geänderte Nachricht darf beim nächsten Laden nicht unter der
 * bereits für einen Sendeversuch verwendeten Kennung verschwinden. */
export function editQueued(queue: Draft['queue'], item: QueuedMessage, text: string) {
  if (text === item.text) return
  if (item.attempted === item.id) {
    const id = editedId(item.id)
    replaceAttempt(queue, item.id, id)
    item.id = id
  }
  item.edited = true
  item.text = text
}

/** Auch nach der erfolgreichen Entnahme kann eine ältere Entwurfsfassung noch die
 * ursprüngliche Kennung enthalten. Sie bezeichnet weiterhin denselben Auftrag. */
export function replaceAttempt(queue: Draft['queue'], old: string, id: string) {
  const attempts = (queue.attempts ??= new Map<string, string>())
  for (const [first, current] of attempts) {
    if (current === old) attempts.set(first, id)
  }
  attempts.set(old, id)
}

export interface Draft extends Omit<Message, 'options'> {
  mail?: SavedDraft['mail']
  review?: PendingReview
  options?: NativeDraft['options']
  /** Der vom Nutzer gewählte Zugriff. `options` fällt nach einem Auftrag ohne Einzelfreigabe von selbst auf „Nur lesen“. */
  access?: DraftAccess | undefined
  /** Diese Auswahl steht noch nicht auf der Platte (remote-control/545). */
  isChoiceUnsaved?: boolean
  planning?: boolean
  plan?: NativePlan | undefined
  collisions: File[]
  queue: {
    items: QueuedMessage[]
    attempts?: Map<string, string>
    confirmed?: Pick<SavedDraft, 'items' | 'revision'>
    /** Abweichende Altfassungen bleiben im Entwurf, bis der Nutzer über sie entscheidet. */
    recovery?: SavedDraft['items']
    /** Eine andere Instanz wartet noch auf den Start. Bis zur Entscheidung weder starten noch entfernen. */
    unconfirmed?: SavedDraft['items']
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

export function followsAutomatically(item: (Message & { id?: string }) | undefined) {
  return !!item && followsAlone(item.options.profile) && (!item.id || !manualStart(item.id))
}

export function queueReady(
  item: Message & { savingId?: boolean; id?: string },
  current: Draft['options'],
  automatic = false
) {
  if (item.savingId || missingAttachments(item) || requiresChoice(item, current)) return false
  return !automatic || followsAutomatically(item)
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
/** Ein Zwischenruf bestätigt nur Text. Bei einem Auftrag gilt die Bestätigung
 * für jeden Teil einzeln, die direkte Übernahme in die Warteschlange ist synchron. */
export function consume(
  draft: Draft,
  message: Message | Pick<Message, 'text'>,
  unchanged = { text: true, quote: true }
) {
  if (unchanged.text && draft.text === message.text) draft.text = ''
  if (!('quote' in message)) return
  if (unchanged.quote && draft.quote === message.quote) draft.quote = ''
  draft.attachments = draft.attachments.filter((file) => !message.attachments.includes(file))
  // Beim Ersetzen einer gleichnamigen Datei bleibt ihr Verweis derselbe.
  draft.references = draft.references.filter(
    (item) =>
      !message.references.includes(item) ||
      (item.kind === 'attachment' && draft.attachments.some((file) => file.name === item.name))
  )
}

export function queueFull({ items, recovery, unconfirmed }: Draft['queue']) {
  return items.length + (recovery?.length ?? 0) + (unconfirmed?.length ?? 0) >= 50
}

export function enqueue(draft: Draft, state: NativeSnapshot) {
  if (
    draft.review ||
    state.phase !== 'active' ||
    !draft.options ||
    draft.options.profile === 'workspace' ||
    queueFull(draft.queue)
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
  if (!followsAutomatically(queue.items[0])) queue.waiting = null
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
