/**
 * Was in den Dateien eines Chats steht (remote-control/375): der ganze Chat und bis zu zwei Enden (`chat-line.ts`). Der
 * ganze nennt vorn die Nummer der letzten Zeile, die er enthält. Beim Laden folgen darauf die Enden nach ihren Nummern;
 * so ist es gleich, ob ein Abbruch die vorige oder die neue Fassung zurückließ. Kennung, Ordner und Name stehen vorn,
 * damit sich auch eine abgeschnittene Datei noch benennen lässt; sonst gilt der Inhalt.
 */
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { StoredChatNotice, NativeEntry } from '../../ports/native-history'
import type { NativeReply } from '../../ports/native-agent-provider'
import { apply, readEnd, storedFields, storedSnapshot, type Raw, type ReadEnd } from './chat-line'
import { decodeNative } from './native-history'
import { joinedHistory } from './native-history-text'

type Turn = NativeEntry['conversation']['history'][number]
type Row = ReadEnd['lines'][number]

const newer = v.object({ format: v.pipe(v.number(), v.minValue(2)) })
const turnRow = v.looseObject({ commandId: v.string(), events: v.array(v.unknown()) })
const wholeText = v.object({
  format: v.literal(1),
  id: v.string(),
  through: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  entry: v.looseObject({
    conversation: v.looseObject({ snapshot: v.looseObject({ sessionId: v.string() }), history: v.array(turnRow) })
  })
})

export const idOf = (entry: NativeEntry): string => entry.conversation.snapshot.sessionId

/** Der Dateiname eines Chats: nie die Kennung selbst, sie kann Zeichen enthalten, die ein Dateisystem anders liest. */
export const chatName = (id: string): string => createHash('sha256').update(id).digest('hex').slice(0, 40)
export const wholeName = (chat: string): string => `${chat}.json`
/** Zwei Plätze, nie ein drittes Ende: Der alte wird erst frei, wenn der ganze Chat sicher liegt. */
export const SLOTS = [1, 2] as const
export type Slot = (typeof SLOTS)[number]
export const endName = (chat: string, slot: Slot): string => `${chat}.${slot}.jsonl`
/** Der Chat zu einer ganzen Datei; `undefined` bei jeder anderen. */
export const chatIn = (name: string): string | undefined => /^([a-f0-9]{40})\.json$/.exec(name)?.[1]

/** Eine Datei, die Minimap selbst zu einem Chat angelegt hat. Anderes in dem Ordner fasst es nicht an. */
export const isOwnName = (name: string): boolean => /^[a-f0-9]{40}\.[\w.]+$/.test(name)

/** So viel wandelt der Hauptthread am Stück um, bevor anderes an die Reihe kommt. */
const PART = 512 * 1024

/** Eine Runde, wie sie jetzt ist: Ereignisse kommen später dazu, und die Objekte daneben ändern sich an Ort und Stelle. */
function frozen(turn: Turn): Turn {
  const own = storedFields(turn)
  const hasObjects = Object.values(own).some((value) => typeof value === 'object')
  return { ...(hasObjects ? structuredClone(own) : own), events: [...turn.events] }
}

/**
 * Der Text der ganzen Datei in Teilen, aus dem Stand von jetzt, auch wenn der Chat danach weiterläuft: Die Runden sind
 * hier schon abgeschrieben, alles Übrige ist Text.
 */
export function wholeParts(entry: NativeEntry, through: number): () => Generator<string> {
  const { conversation, commandReceipts: _receipts, disputedReceipts: _disputes, ...rest } = entry
  const history = joinedHistory(conversation.history).map(frozen)
  const name = (entry.title ?? conversation.history[0]?.prompt ?? '').slice(0, 200)
  const head = JSON.stringify({ format: 1, id: idOf(entry), environment: entry.environment, name, through })
  const snapshot = JSON.stringify(storedSnapshot(conversation.snapshot))
  // `conversation` steht als Letztes, und darin die Runden: So lassen sie sich anhängen.
  const start = `${head.slice(0, -1)},"entry":{${JSON.stringify(rest).slice(1, -1)},"conversation":{"snapshot":${snapshot},"history":[`
  return function* () {
    let part = start
    for (const [index, turn] of history.entries()) {
      part += (index ? ',' : '') + JSON.stringify(turn)
      if (part.length < PART) continue
      yield part
      part = ''
    }
    yield part + ']}}}\n'
  }
}

export interface ReadChat {
  hasTeamFile?: boolean
  entry: NativeEntry
  /** Die höchste Nummer, die irgendwo vergeben ist. */
  last: number
  /** So groß ist die ganze Datei, in Zeichen. */
  size: number
  ends: Partial<Record<Slot, Pick<ReadEnd, 'length' | 'isTorn'>>>
  slot: Slot
  /** Es fehlen Zeilen: Der Chat gilt bis dahin, und die Enden bleiben beiseite liegen. */
  isCut: boolean
}

function wholeIn(chat: string, text: string): NativeReply<v.InferOutput<typeof wholeText>> {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return { reason: 'corrupt' }
  }
  if (v.is(newer, value)) return { reason: 'unsupported-version' }
  // Nur geprüft, nicht umgeformt: Was das Schema hier nicht nennt, prüft `decodeNative`.
  if (!v.is(wholeText, value)) return { reason: 'corrupt' }
  // Sonst hat jemand Dateien vertauscht.
  const isOwn = chatName(value.id) === chat && value.entry.conversation.snapshot.sessionId === value.id
  return isOwn ? { value } : { reason: 'corrupt' }
}
function decoded(entry: unknown): NativeEntry | undefined {
  const read = decodeNative({ format: 1, entries: [entry] })
  return 'value' in read ? read.value[0] : undefined
}

/**
 * Die Enden in der Reihenfolge ihrer Nummern, bis die erste fehlt. Steht eine Nummer zweimal da, mit verschiedenem Inhalt,
 * weiß niemand, welche gilt: Der Chat endet davor, wie bei einer Lücke.
 */
function chained(ends: readonly ReadEnd[], through: number) {
  const rows = ends.flatMap(({ lines }) => lines).toSorted((one, other) => one.n - other.n)
  const isTwice = (row: Row, index: number): boolean =>
    row.n > through && rows[index + 1]?.n === row.n && JSON.stringify(rows[index + 1]) !== JSON.stringify(row)
  const unsure = rows.find(isTwice)?.n
  const next = []
  let at = through
  for (const row of rows) {
    if (row.n <= at) continue
    if (row.n !== at + 1 || row.n === unsure) break
    next.push(row)
    at = row.n
  }
  const last = Math.max(through, rows.at(-1)?.n ?? 0)
  return { rows: next, last, isCut: at < last || ends.some(({ isBroken }) => isBroken) }
}

/** Ein Chat aus seinen Dateien. */
export function readChat(chat: string, text: string, texts: Partial<Record<Slot, string>>): NativeReply<ReadChat> {
  const whole = wholeIn(chat, text)
  if ('reason' in whole) return whole
  const { id, through, entry } = whole.value
  const read = SLOTS.flatMap((slot) => (texts[slot] === undefined ? [] : [{ slot, ...readEnd(texts[slot], id) }]))
  if (read.some(({ isNewer }) => isNewer)) return { reason: 'unsupported-version' }
  const { rows, last, isCut } = chained(read, through)
  const newest = read.toSorted((one, other) => (one.lines.at(-1)?.n ?? 0) - (other.lines.at(-1)?.n ?? 0)).at(-1)
  // Ein Ende, das schon ganz im Chat steht, blieb nach einem Abbruch liegen: Sein Platz ist frei.
  const open = read.filter(({ lines, isBroken }) => isBroken || (lines.at(-1)?.n ?? 0) > through)
  const found = {
    last,
    size: text.length,
    ends: Object.fromEntries(open.map(({ slot, length, isTorn }) => [slot, { length, isTorn }])),
    slot: newest?.slot ?? SLOTS[0]
  }
  apply(entry as Raw, rows)
  const joined = decoded(entry)
  if (joined) return { value: { ...found, entry: joined, isCut } }
  // Die Zeilen passen der Form nach, ergeben aber keinen gültigen Chat: Dann gilt er bis vor die erste, die nicht passt.
  const before = validUntil(chat, text, rows)
  return before ? { value: { ...found, entry: before, isCut: true } } : { reason: 'corrupt' }
}

/** Der Chat mit so vielen Zeilen, wie zusammen gültig sind; gesucht durch Halbieren, jeder Versuch liest ihn neu. */
function validUntil(chat: string, text: string, rows: readonly Row[]): NativeEntry | undefined {
  function entryWith(count: number): NativeEntry | undefined {
    const whole = wholeIn(chat, text)
    if ('reason' in whole) return undefined
    apply(whole.value.entry as Raw, rows.slice(0, count))
    return decoded(whole.value.entry)
  }
  let best = rows.length ? entryWith(0) : undefined
  let [valid, invalid] = [0, rows.length]
  while (best && invalid - valid > 1) {
    const middle = Math.floor((valid + invalid) / 2)
    const entry = entryWith(middle)
    if (entry) [best, valid] = [entry, middle]
    else invalid = middle
  }
  return best
}

/** Kennung, Ordner und Name aus dem Anfang einer Datei, die sich als Ganzes nicht lesen lässt. */
export function headIn(text: string): Pick<StoredChatNotice, 'id' | 'environment' | 'name'> {
  const found: Pick<StoredChatNotice, 'id' | 'environment' | 'name'> = {}
  const start = text.slice(0, 4_000)
  for (const key of ['id', 'environment', 'name'] as const) {
    const match = new RegExp(`"${key}":("(?:[^"\\\\]|\\\\.)*")`).exec(start)?.[1]
    if (match === undefined) continue
    try {
      found[key] = String(JSON.parse(match))
    } catch {
      // Ohne diese Angabe steht der Chat trotzdem da.
    }
  }
  return found
}
