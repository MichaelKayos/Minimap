/**
 * Das Weltbild eines Agenten und wie es aus seinem Journal entsteht (agents-actors-and-personas/71, E152): derselbe
 * Reduzierer `apply` im Betrieb und beim Nachspielen (`replay`). Rein: keine Uhr, kein Zufall, keine Wirkung. Beim
 * Nachspielen ruft darum niemand ein Modell und schreibt niemand eine Antwort.
 *
 * - **Quittungsbuch:** Je Wirkung steht in `receipts` ihr Stand unter ihrem Schlüssel (Knoten und Nachricht).
 *   `planned`: beschlossen, noch nicht begonnen; `sent`: begonnen, Ausgang offen. An diesem Unterschied erkennt die
 *   Laufzeit nach einem Neustart, was sie nachholen darf und was nicht (`src/main/agents/runtime.ts`). Kam eine Pause,
 *   bevor der Turn eines begonnenen Gedankens startete, nimmt eine Zeile `sent` ohne Session den Beginn zurück.
 * - **`running` gilt je Chat:** Gedanken, Nachrichten und Quittungen liegen je Chat; zwei Chats halten sich nicht auf.
 * - **Nachricht:** `unanswered`, bis ein Gedanke sie bekommt (`in-thought`) oder eine Antwort beschlossen ist
 *   (`reply-planned`); dann `answered`. Scheitert die Zustellung, bleibt sie unbeantwortet (`undelivered`): Der Agent
 *   versucht es nicht erneut, sie hält die nächste Nachricht nicht auf, und der Status nennt den Grund.
 * - **Größe:** Lesen und Schreiben des Journals gehen durch dasselbe Schema (`journalEntrySchema`); es kürzt einen zu
 *   langen Text, statt die Zeile abzulehnen. Wie viel vom Erledigten bleibt, bestimmt `pruned`; Offenes bleibt immer
 *   und nimmt dem Erledigten keinen Platz.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { agentFaultSchema, agentStepSchema } from '../contract/minimap-agents'
import { clip } from '../prompts/clip'
import { REPLY_TEMPLATES } from './model'

const id = v.pipe(v.string(), v.nonEmpty(), v.maxLength(400))
/** So viele Bytes behält das Journal je Text; jede Nachricht der Inbox passt ganz hinein. */
const TEXT_BYTES = 200_000
const encoder = new TextEncoder()
const bytesOf = (value: string): number => encoder.encode(value).length
/** Ein UTF-16-Zeichen hat höchstens drei Bytes: Ein kurzer Text braucht keine Messung. */
const fitsText = (value: string) => value.length * 3 <= TEXT_BYTES || bytesOf(value) <= TEXT_BYTES
const text = v.pipe(
  v.string(),
  v.transform((value) => (fitsText(value) ? value : clip(value, TEXT_BYTES, 'bytes')))
)

/** Die Session eines Chats; alle seine Gedanken laufen in ihr, nie zwei zugleich. */
const sessionSchema = v.object({
  id: sessionIdSchema,
  /** Der Ordner, in dem die Session begann; in einem anderen beginnt eine neue. */
  environment: v.pipe(v.string(), v.nonEmpty())
})

const messageSchema = v.object({
  id,
  text,
  environment: v.pipe(v.string(), v.nonEmpty()),
  state: v.picklist(['unanswered', 'in-thought', 'reply-planned', 'answered', 'undelivered']),
  /** Was der Agent darauf schrieb. */
  reply: v.optional(text)
})
const thoughtSchema = v.object({
  effectId: id,
  message: id,
  state: v.picklist(['running', 'ended']),
  answer: v.optional(text),
  fault: v.optional(agentFaultSchema),
  /** Eine Antwort dazu ist beschlossen. */
  delivered: v.boolean()
})

const effectSchema = v.variant('kind', [
  v.object({ kind: v.literal('api-read'), effectId: id, message: id, operation: v.string() }),
  v.object({
    kind: v.literal('write-reply'),
    effectId: id,
    message: id,
    template: v.picklist(REPLY_TEMPLATES),
    /** Der Gedanke, den die Antwort zustellt. */
    thought: v.optional(id),
    /** Die gelesene Ansicht für die Vorlage. */
    view: v.optional(text)
  }),
  v.object({ kind: v.literal('start-thought'), effectId: id, message: id, view: v.optional(text) })
])
/** Eine beschlossene Wirkung als Daten; der Ausführer der Laufzeit führt sie aus. Der Satz ist geschlossen (M4). */
export type PlannedEffect = v.InferOutput<typeof effectSchema>

const receiptSchema = v.object({
  effect: effectSchema,
  state: v.picklist(['planned', 'sent', 'ok', 'failed']),
  /** Der fertige Text einer Antwort, seit sie begonnen ist: Eine Wiederholung schreibt denselben. */
  text: v.optional(text),
  /** Was `read` las. */
  value: v.optional(text),
  /** Warum die Wirkung scheiterte; Zeilen vor REL-4 haben keinen Grund. */
  reason: v.optional(agentFaultSchema)
})
export type Receipt = v.InferOutput<typeof receiptSchema>

const chatSchema = v.object({
  messages: v.array(messageSchema),
  thoughts: v.array(thoughtSchema),
  receipts: v.record(v.string(), receiptSchema),
  session: v.optional(sessionSchema),
  /** Erledigte Nachrichten, die nur noch als Kennung stehen (`pruned`). */
  settled: v.array(id),
  /** Ebenso, aber ohne zugestellte Antwort: Der Chat nennt sie weiter offen, nur das Journal hält sie zurück. */
  undelivered: v.optional(v.array(id), [])
})
export type ChatWorld = v.InferOutput<typeof chatSchema>

const whySchema = v.object({ at: v.number(), steps: v.array(agentStepSchema) })
const worldSchema = v.object({
  brain: v.boolean(),
  chats: v.record(v.string(), chatSchema),
  fault: v.optional(v.object({ kind: v.picklist(['brain', 'delivery']), reason: agentFaultSchema })),
  why: v.optional(whySchema)
})
export type World = v.InferOutput<typeof worldSchema>

const inputSchema = v.variant('type', [
  /** Eine Nachricht des Menschen; `brain`: Kann der Agent gerade denken? */
  v.object({
    type: v.literal('message'),
    chat: id,
    message: id,
    text,
    environment: v.pipe(v.string(), v.nonEmpty()),
    brain: v.boolean()
  }),
  /** Das Ergebnis von `read` oder `reply`; ohne Grund gelungen. */
  v.object({
    type: v.literal('effect-ended'),
    chat: id,
    effectId: id,
    value: v.optional(text),
    reason: v.optional(agentFaultSchema)
  }),
  /** Das Ende eines Gedankens: seine Antwort oder der Grund. `session`: die Session des Chats danach, wenn es sie gibt. */
  v.object({
    type: v.literal('thought-ended'),
    chat: id,
    effectId: id,
    answer: v.optional(text),
    fault: v.optional(agentFaultSchema),
    session: v.optional(sessionSchema)
  })
])
export type AgentInput = v.InferOutput<typeof inputSchema>

const at = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const journalEntrySchema = v.variant('kind', [
  /** Ein Takt: Eingabe, Beschluss und Wirkungen in einer Zeile, also ganz oder gar nicht. */
  v.object({
    kind: v.literal('tick'),
    at,
    input: inputSchema,
    effects: v.array(effectSchema),
    steps: v.array(agentStepSchema)
  }),
  /**
   * Vor dem Versand einer Antwort (mit `text`) oder eines Gedankens (mit `session`). Für einen Gedanken ohne `session`:
   * Er begann doch nicht und ist wieder nur beschlossen.
   */
  v.object({
    kind: v.literal('sent'),
    at,
    chat: id,
    effectId: id,
    text: v.optional(text),
    session: v.optional(sessionSchema)
  }),
  /** Der Stand, mit dem ein gekürztes Journal beginnt. */
  v.object({ kind: v.literal('world'), at, world: worldSchema })
])
export type JournalEntry = v.InferOutput<typeof journalEntrySchema>

export const emptyWorld = (): World => ({ brain: false, chats: {} })
const emptyChat = (): ChatWorld => ({ messages: [], thoughts: [], receipts: {}, settled: [], undelivered: [] })

/** Kennt der Agent die Nachricht schon? Dann löst sie nichts mehr aus. */
export function knowsMessage(world: World, chat: string, message: string): boolean {
  const known = world.chats[chat]
  return (
    !!known &&
    (known.settled.includes(message) ||
      known.undelivered.includes(message) ||
      known.messages.some((entry) => entry.id === message))
  )
}

/** Die Chats mit dem neuen Stand von `name` am Ende: Ihre Reihenfolge sagt, welcher am längsten ruht (`pruned`). */
const withChat = (chats: World['chats'], name: string, chat: ChatWorld): World['chats'] => ({
  ...Object.fromEntries(Object.entries(chats).filter(([other]) => other !== name)),
  [name]: chat
})

type Fault = World['fault']

function applyEffectEnd(chat: ChatWorld, input: Extract<AgentInput, { type: 'effect-ended' }>, fault: Fault): Fault {
  const receipt = chat.receipts[input.effectId]
  if (!receipt || receipt.state === 'ok' || receipt.state === 'failed') return fault
  receipt.state = input.reason ? 'failed' : 'ok'
  if (input.value !== undefined) receipt.value = input.value
  if (input.reason) receipt.reason = input.reason
  if (receipt.effect.kind !== 'write-reply') return fault
  const message = chat.messages.find((entry) => entry.id === receipt.effect.message)
  if (message) message.state = input.reason ? 'undelivered' : 'answered'
  if (input.reason) return { kind: 'delivery', reason: input.reason }
  return fault?.kind === 'delivery' ? undefined : fault
}

function applyThoughtEnd(chat: ChatWorld, input: Extract<AgentInput, { type: 'thought-ended' }>, fault: Fault): Fault {
  const receipt = chat.receipts[input.effectId]
  const thought = chat.thoughts.find((entry) => entry.effectId === input.effectId)
  if (!receipt || !thought || thought.state === 'ended') return fault
  receipt.state = input.fault ? 'failed' : 'ok'
  thought.state = 'ended'
  if (input.answer !== undefined) thought.answer = input.answer
  if (input.fault) thought.fault = input.fault
  if (input.session) chat.session = input.session
  else delete chat.session
  if (input.fault) return { kind: 'brain', reason: input.fault }
  return fault?.kind === 'brain' ? undefined : fault
}

/** Nur die Eingabe eines Takts, noch ohne seinen Beschluss: Damit wertet `tick` den Baum aus. */
export function applyInput(world: World, input: AgentInput): World {
  const chat = structuredClone(world.chats[input.chat] ?? emptyChat())
  const chats = withChat(world.chats, input.chat, chat)
  if (input.type === 'message') {
    if (!knowsMessage(world, input.chat, input.message))
      chat.messages.push({
        id: input.message,
        text: input.text,
        environment: input.environment,
        state: 'unanswered'
      })
    return { ...world, chats, brain: input.brain }
  }
  const { fault: before, ...rest } = world
  const fault =
    input.type === 'effect-ended' ? applyEffectEnd(chat, input, before) : applyThoughtEnd(chat, input, before)
  return { ...rest, chats, ...(fault && { fault }) }
}

function applyEffect(chat: ChatWorld, effect: PlannedEffect): void {
  chat.receipts[effect.effectId] = { effect, state: 'planned' }
  const message = chat.messages.find((entry) => entry.id === effect.message)
  if (effect.kind === 'start-thought') {
    chat.thoughts.push({ effectId: effect.effectId, message: effect.message, state: 'running', delivered: false })
    if (message) message.state = 'in-thought'
  }
  if (effect.kind === 'write-reply') {
    if (message) message.state = 'reply-planned'
    const thought = chat.thoughts.find((entry) => entry.effectId === effect.thought)
    if (thought) thought.delivered = true
  }
}

/** Nur Warten ist kein Beschluss, nach dem jemand „Warum?“ fragt. */
const decides = (steps: World['why'] & object) =>
  steps.steps.some((step) => step.kind === 'action' && step.action !== 'wait')

type EntryOf<K extends JournalEntry['kind']> = Extract<JournalEntry, { kind: K }>

/** Der Beginn einer Wirkung; ein Gedanke ohne Session begann doch nicht und ist wieder nur beschlossen. */
function applySent(world: World, entry: EntryOf<'sent'>): World {
  const chat = structuredClone(world.chats[entry.chat] ?? emptyChat())
  const receipt = chat.receipts[entry.effectId]
  if (receipt) {
    receipt.state = receipt.effect.kind === 'start-thought' && !entry.session ? 'planned' : 'sent'
    if (entry.text !== undefined) {
      receipt.text = entry.text
      const message = chat.messages.find((one) => one.id === receipt.effect.message)
      if (message) message.reply = entry.text
    }
  }
  if (entry.session) chat.session = entry.session
  return { ...world, chats: withChat(world.chats, entry.chat, chat) }
}

/** Ein ganzer Takt: erst die Eingabe, dann die beschlossenen Wirkungen und das „Warum?“. */
function applyTick(world: World, entry: EntryOf<'tick'>): World {
  const next = applyInput(world, entry.input)
  const chat = next.chats[entry.input.chat]
  if (chat) for (const effect of entry.effects) applyEffect(chat, effect)
  const why = { at: entry.at, steps: entry.steps }
  return decides(why) ? { ...next, why } : next
}

/** Wendet eine Zeile des Journals an und gibt ein neues Weltbild zurück. Eine Art ohne Fall ist ein Typfehler. */
export function apply(world: World, entry: JournalEntry): World {
  switch (entry.kind) {
    case 'world':
      return entry.world
    case 'sent':
      return applySent(world, entry)
    case 'tick':
      return applyTick(world, entry)
  }
}

/** Baut das Weltbild aus den Zeilen eines Journals neu, ohne `tick` und ohne Ausführer. */
export const replay = (entries: readonly JournalEntry[]): World => entries.reduce(apply, emptyWorld())

const KEPT_MESSAGES = 20
/** So viele Kennungen erledigter Nachrichten bleiben je Chat; ältere schützt die Antwort, die im Chat steht. */
const KEPT_IDS = 500
const isSettled = (state: ChatWorld['messages'][number]['state']) => state === 'answered' || state === 'undelivered'

/** Die Nachrichten, zu denen noch etwas aussteht: eine Antwort, eine begonnene Wirkung oder ein Gedanke. */
export function openMessages({ messages, receipts, thoughts }: ChatWorld): Set<string> {
  return new Set([
    ...messages.filter(({ state }) => !isSettled(state)).map((message) => message.id),
    ...Object.values(receipts)
      .filter(({ state }) => state === 'planned' || state === 'sent')
      .map(({ effect }) => effect.message),
    ...thoughts.filter(({ state, delivered }) => state === 'running' || !delivered).map(({ message }) => message)
  ])
}

/**
 * So viele Bytes behält das Erledigte aller Chats zusammen, je Teil für sich: Lange Nachrichten verdrängen keine
 * Session, und viele beantwortete keine nicht zugestellte. Zusammen 384 KiB, also deutlich unter der Größe, ab der das
 * Journal neu beginnt; Session und Kennungen reichen für mehrere Hundert Chats.
 */
const KEPT_BYTES = { messages: 128 * 1024, session: 128 * 1024, undelivered: 64 * 1024, settled: 64 * 1024 }
type KeptPart = keyof typeof KEPT_BYTES
/** So viele Bytes kostet ein Chat über seinen Namen und Inhalt hinaus. */
const FRAME_BYTES = 128
/** Erst die jüngsten Kennungen jedes Chats, dann die übrigen: Kein Chat mit vielen nimmt den anderen den Platz. */
const ID_ROUNDS = [
  [-20, undefined],
  [-KEPT_IDS, -20]
] as const

/**
 * Das Weltbild für den Anfang eines gekürzten Journals. Offenes bleibt immer ganz und zählt nicht mit. Das Erledigte
 * (letzte Nachrichten, Session, Kennungen), auch das eines Chats mit Offenem, ist für jede Zahl von Chats begrenzt
 * (`KEPT_BYTES`); es fällt vom Chat an weg, der am längsten ruht. Nur die Session eines Chats mit Offenem bleibt immer:
 * In ihr läuft vielleicht gerade ein Gedanke. Eine vergessene beantwortete Nachricht löst nichts mehr aus, weil ihr Chat
 * sie nicht mehr offen nennt (`AgentChats.open`).
 */
export function pruned(world: World): World {
  const left = { ...KEPT_BYTES }
  function take(part: KeptPart, name: string, value: unknown, always = false): boolean {
    const size = FRAME_BYTES + bytesOf(JSON.stringify([name, value]))
    if (size > left[part] && !always) return false
    left[part] -= size
    return true
  }

  const chats = Object.entries(world.chats)
    .toReversed()
    .map(([name, chat]) => {
      const open = openMessages(chat)
      const recent = chat.messages.slice(-KEPT_MESSAGES).filter((message) => !open.has(message.id))
      const kept = new Set([
        ...open,
        ...(recent.length && take('messages', name, recent) ? recent.map((message) => message.id) : [])
      ])
      const gone = (state: 'answered' | 'undelivered') =>
        chat.messages.filter((message) => message.state === state && !kept.has(message.id)).map(({ id: old }) => old)
      const short: ChatWorld = {
        messages: chat.messages.filter((message) => kept.has(message.id)),
        // Zu Erledigtem sagt die Nachricht alles; Gedanke und Quittung hielten denselben Text noch zweimal.
        thoughts: chat.thoughts.filter((thought) => open.has(thought.message)),
        receipts: Object.fromEntries(
          Object.entries(chat.receipts).filter(([, { effect }]) => open.has(effect.message))
        ),
        ...(chat.session && take('session', name, chat.session, open.size > 0) && { session: chat.session }),
        ...{ settled: [], undelivered: [] }
      }
      const ids = {
        settled: [...chat.settled, ...gone('answered')],
        undelivered: [...chat.undelivered, ...gone('undelivered')]
      }
      return { name, short, ids }
    })

  for (const part of ['undelivered', 'settled'] as const)
    for (const [from, to] of ID_ROUNDS)
      for (const { name, short, ids } of chats) {
        const more = ids[part].slice(from, to)
        // Die älteren nur, wenn die jüngsten schon Platz fanden.
        if (more.length && (!to || short[part].length) && take(part, name, more))
          short[part] = [...more, ...short[part]]
      }

  // Ein Chat ohne Inhalt sagt nichts mehr.
  const says = ({ messages, settled, undelivered, session }: ChatWorld) =>
    messages.length || settled.length || undelivered.length || session
  const kept = chats.filter(({ short }) => says(short)).map(({ name, short }) => [name, short] as const)
  return { ...world, chats: Object.fromEntries(kept.toReversed()) }
}
