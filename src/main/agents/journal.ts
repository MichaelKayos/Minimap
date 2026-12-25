/**
 * Das Journal eines Agenten (agents-actors-and-personas/71, E36, E154): JSON-Zeilen unter
 * `.minimap/agents/<id>/journal/`, von Git ausgenommen durch die `.gitignore` des Ordners. Ordner und Datei entstehen
 * erst mit dem ersten Takt; ein geöffnetes Projekt ändert sich davon nicht. Der Ordner des mitgelieferten Agenten
 * enthält nur Daten dieses Rechners und bleibt ganz außerhalb von Git, auch die `.gitignore` selbst (E252).
 *
 * **Vertrauen (Z5):** Der Name der Datei hängt an einem Geheimnis dieses Rechners (`name`). Ein Journal, das jemand mit
 * dem Projekt verteilt, hat einen anderen Namen und wird nie gelesen; sonst könnte es offene Gedanken und fremde
 * Sessions unterschieben.
 *
 * Eine Zeile ist geschrieben oder nicht (`EnvironmentFiles.update` ersetzt die Datei als Ganzes). Wird die Datei zu
 * groß, beginnt sie neu mit dem gekürzten Weltbild (`pruned`). Ein unlesbares Journal fasst Minimap nicht an: Der Agent
 * ruht, statt mit leerem Gedächtnis alles noch einmal zu tun.
 *
 * **Was hier steht, lässt sich wieder lesen:** Geschrieben wird nur, was das Schema des Lesens annimmt (es kürzt lange
 * Texte), und nur, was in `maxBytes` passt. Füllt Offenes die Datei, nimmt sie keine neue Nachricht mehr an (`full`).
 *
 * **Das Ende von Begonnenem passt immer,** für jede Zahl gleichzeitiger Gedanken. Eine Antwort steht bis zu ihrer
 * Quittung dreimal im Weltbild, eine Ansicht zweimal; reicht der Platz dafür nicht, kürzt das Journal diese Texte
 * stärker, zuletzt auf 128 Zeichen (`SHORTER`). Das Weltbild im Speicher hält sie ganz, der Chat bekommt also die ganze
 * Antwort, und sobald Platz ist, steht sie wieder ganz hier. Nur nach einem Absturz genau dann ist sie gekürzt. Die
 * Nachrichten des Menschen kürzt das nie. Die Rechnung für 16 MiB:
 *
 * - 8 MiB (`MESSAGES_UNTIL`): Beim Annehmen einer Nachricht ist die Datei mit ihr nicht größer. Alle Nachrichten, die
 *   offen sind, stehen darin, und danach kommen nur noch Enden hinzu.
 * - 7 MiB (`RESERVED`): Was die Enden aller offenen Nachrichten höchstens brauchen (`endBytes`), auf 128 Zeichen
 *   gekürzt. Mehr offene Nachrichten nimmt das Journal nicht an.
 * - 1 MiB: das Erledigte (384 KiB, `pruned`) und die neue Zeile.
 */
import * as v from 'valibot'
import type { AgentDefinition } from '../../shared/agents/model'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import {
  journalEntrySchema,
  openMessages,
  pruned,
  replay,
  type JournalEntry,
  type World
} from '../../shared/agents/world'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { EnvironmentFiles } from '../ports/environment-files'

type JournalFiles = Pick<EnvironmentFiles, 'kind' | 'makeFolder' | 'readText' | 'update' | 'createExclusive'>

/** Was Git im Ordner eines Agenten nicht sieht (`.gitignore`). */
const IGNORE = { project: 'journal/\nwork/\n', shipped: '*\n' } as const
/** Ab so vielen Bytes beginnt die Datei neu. */
const COMPACT_AT = 512 * 1024
/** Größer wird die Datei nie, und so weit wird sie gelesen. Über `COMPACT_AT` hinaus wächst sie nur mit Offenem. */
const maxBytes = 16 * 1024 * 1024
/** Bis hier nimmt sie neue Nachrichten an. */
const MESSAGES_UNTIL = maxBytes / 2

/** So viel davon halten die Enden aller offenen Nachrichten höchstens (`endBytes`). */
const RESERVED = 7 * 1024 * 1024
/** Auf so viele Zeichen kürzt das Journal Antworten und Ansichten nacheinander, bis das Ende von Begonnenem passt. */
const SHORTER = [65_536, 16_384, 4_096, 1_024, 128]

const bytesOf = (text: string): number => Buffer.byteLength(text, 'utf8')

/**
 * So viele Bytes braucht das Ende einer offenen Nachricht höchstens, wenn jeder Text auf 128 Zeichen gekürzt ist:
 * sechs Texte (Ansicht und Antwort) zu 128 Zeichen, die in JSON je bis zu sechs Bytes haben, sind 4,5 KiB; Gedanke, drei
 * Quittungen und Session darum herum unter 1 KiB, dazu ihre Kennungen, je unter sechzehnmal. Der Rest ist Reserve.
 */
const endBytes = (chat: string, message: string, environment: string): number =>
  8 * 1024 + 16 * bytesOf(JSON.stringify([chat, message, environment]))

/** Findet mit dieser Nachricht noch das Ende von allem Platz, was offen ist? */
function endsFit(world: World, added: { chat: string; message: string; environment: string }): boolean {
  let needed = endBytes(added.chat, added.message, added.environment)
  for (const [name, chat] of Object.entries(world.chats)) {
    const open = openMessages(chat)
    for (const { id, environment } of chat.messages) if (open.has(id)) needed += endBytes(name, id, environment)
  }
  return needed <= RESERVED
}

/** Kopf und Ende mit Marke, zusammen höchstens `chars`. Schneller als `clip`: Hier geht es um viele MiB je Zeile. */
function shortened(text: string, chars: number): string {
  if (text.length <= chars) return text
  const end = Math.floor(chars / 4)
  // Ein zerschnittenes Ersatzpaar fällt ganz weg.
  const head = text.slice(0, chars - end - 5).replace(/[\uD800-\uDBFF]$/u, '')
  return `${head}\n[…]\n${text.slice(-end).replace(/^[\uDC00-\uDFFF]/u, '')}`
}

/**
 * Darf das Journal diesen Text stärker kürzen? Antworten und Ansichten ja, eine Nachricht des Menschen nicht: Nur sie
 * hat ihren `text` neben einer Umgebung.
 */
const isShortenable = (holder: object, key: string, value: unknown): value is string =>
  typeof value === 'string' &&
  (key === 'text' ? !('environment' in holder) : ['answer', 'reply', 'value', 'view'].includes(key))

/** Die Längen aller Texte, die das Journal kürzen darf. */
const lengthsOf = (holder: object): number[] =>
  Object.entries(holder).flatMap(([key, value]: [string, unknown]) => {
    if (isShortenable(holder, key, value)) return [value.length]
    return typeof value === 'object' && value !== null ? lengthsOf(value) : []
  })

/** Die Zeile zu einem geprüften Eintrag, Antworten und Ansichten auf `chars` gekürzt. */
function lineOf(entry: JournalEntry, chars = Infinity): string {
  if (chars === Infinity) return `${JSON.stringify(entry)}\n`
  const shorter = function (this: object, key: string, value: unknown): unknown {
    return isShortenable(this, key, value) ? shortened(value, chars) : value
  }
  return `${JSON.stringify(entry, shorter)}\n`
}

/** Beide Zeilen, so wenig gekürzt, dass sie in `limit` passen; eine neue Nachricht kürzt dafür nichts. */
function fitting(start: JournalEntry, entry: JournalEntry, limit: number, shorten: boolean): string | undefined {
  const lengths = [...lengthsOf(start), ...lengthsOf(entry)]
  for (const chars of shorten ? [Infinity, ...SHORTER] : [Infinity]) {
    // Schon die Zeichen allein sind zu viel: Den Text dazu gar nicht erst bauen, er könnte Hunderte MiB haben.
    if (lengths.reduce((sum, length) => sum + Math.min(length, chars), 0) > limit) continue
    const next = lineOf(start, chars) + lineOf(entry, chars)
    if (bytesOf(next) <= limit) return next
  }
  return undefined
}

/** Der Eintrag, wie das Lesen ihn annimmt; `undefined`, wenn es ihn ablehnte. */
function checked(entry: JournalEntry): JournalEntry | undefined {
  const parsed = v.safeParse(journalEntrySchema, entry)
  return parsed.success ? parsed.output : undefined
}

/** Die Zeilen der Datei; eine, die niemand hier geschrieben hat, macht das Journal unlesbar. */
function entriesOf(text: string): JournalEntry[] | undefined {
  const entries: JournalEntry[] = []
  for (const raw of text.split('\n')) {
    if (!raw) continue
    const parsed = v.safeParse(journalEntrySchema, parsedJson(raw))
    if (!parsed.success) return undefined
    entries.push(parsed.output)
  }
  return entries
}

export interface AgentJournal {
  readonly world: World
  /**
   * Hängt eine Zeile an; `before` ist das Weltbild ohne sie, falls die Datei neu beginnt. `full`: Es ist zu viel offen;
   * die Datei ist unverändert.
   */
  append(entry: JournalEntry, before: World): Promise<'written' | 'full' | 'failed'>
}

export async function openAgentJournal(
  files: JournalFiles,
  root: AbsolutePath,
  agentId: string,
  name: string,
  origin: AgentDefinition['origin'] = 'project'
): Promise<AgentJournal | { reason: 'journal-unavailable' }> {
  const unavailable = { reason: 'journal-unavailable' } as const
  const metadata = childEntry(ROOT_ENTRY, '.minimap')
  const agents = childEntry(metadata, 'agents')
  const own = childEntry(agents, agentId)
  const folder = own && childEntry(own, 'journal')
  const file = folder && childEntry(folder, `${name}.jsonl`)
  if (!own || !folder || !file) return unavailable
  const folders: readonly EntryPath[] = [metadata, agents, own, folder]

  /** Kein Ordner auf dem Weg ist ein Verweis: Das Journal bleibt im Projekt. `undefined`: Es gibt ihn noch nicht. */
  async function placed(create: boolean): Promise<boolean | undefined> {
    for (const entry of folders) {
      const kind = await files.kind(root, entry, { follow: false })
      if (kind === 'folder') continue
      if (typeof kind === 'string' || kind.reason !== 'missing') return false
      if (!create) return undefined
      const made = await files.makeFolder(root, entry)
      if (typeof made !== 'string') return false
      if (made === 'exists' && (await files.kind(root, entry, { follow: false })) !== 'folder') return false
    }
    return true
  }

  let ignoreChecked = false
  async function prepared(ignore: EntryPath): Promise<boolean> {
    if (!(await placed(true))) return false
    const written = await files.createExclusive(root, ignore, IGNORE[origin])
    if (!('reason' in written)) return true
    if (written.reason !== 'exists') return false
    if (origin === 'shipped' && !ignoreChecked) {
      ignoreChecked = true
      // Genau so schrieb Minimap sie vor E252; jeder andere Inhalt ist vom Nutzer und bleibt. Gelingt es nicht, bleibt
      // sie, wie sie ist, und das Journal geht weiter.
      await files.update(root, ignore, (text) => (text === IGNORE.project ? IGNORE.shipped : undefined))
    }
    return true
  }

  const there = await placed(false)
  if (there === false) return unavailable
  const read = there ? await files.readText(root, file, { maxBytes }) : ({ reason: 'missing' } as const)
  if ('reason' in read && read.reason !== 'missing') return unavailable
  const entries = 'text' in read ? entriesOf(read.text) : []
  if (!entries) return unavailable

  return {
    world: replay(entries),
    async append(given, before) {
      const entry = checked(given)
      if (!entry || !(await prepared(childEntry(own, '.gitignore')))) return 'failed'
      const message = entry.kind === 'tick' && entry.input.type === 'message' ? entry.input : undefined
      if (message && !endsFit(before, message)) return 'full'
      let full = false
      const result = await files.update(
        root,
        file,
        (text = '') => {
          if (bytesOf(text) < COMPACT_AT) return text + lineOf(entry)
          const start = checked({ kind: 'world', at: entry.at, world: pruned(before) })
          if (!start) return undefined
          const next = fitting(start, entry, message ? MESSAGES_UNTIL : maxBytes, !message)
          full = next === undefined
          return next
        },
        { create: true, maxBytes }
      )
      if (full) return 'full'
      return 'reason' in result || !result.written ? 'failed' : 'written'
    }
  }
}
