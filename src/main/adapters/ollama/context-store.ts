/**
 * Der volle Modellkontext je Gespräch (G10): `ollama/<threadId>.json` unter den App-Daten, mit allen Nachrichten,
 * Werkzeugaufrufen und ungekürzten Ergebnissen. Ollama hält keine Gespräche; der Speicher der Ansicht
 * (`native-sessions.json`) hält nur, was die Oberfläche zeigt. Gelesen mit Valibot, geschrieben über eine
 * temporäre Datei und Umbenennen, nie halb. Das Modell ist je Gespräch fest (G22).
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import { absolutePathSchema, type AbsolutePath } from '../../../shared/brands'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { OllamaMessage } from '../../ports/ollama-api'

const VERSION = 1
const text = v.pipe(v.string(), v.maxLength(16 * 1024 * 1024))
const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const message = v.object({
  role: v.picklist(['user', 'assistant', 'tool']),
  content: text,
  thinking: v.optional(text),
  toolCalls: v.optional(v.array(v.object({ id: name, name, arguments: v.record(v.string(), v.unknown()) }))),
  toolCallId: v.optional(name),
  toolName: v.optional(name)
})
const stored = v.object({
  version: v.literal(VERSION),
  model: v.nullable(name),
  messages: v.array(message),
  // Ältere Dateien haben keinen; dann fehlt er bis zum nächsten Lauf (G36).
  system: v.optional(text),
  origin: v.optional(v.object({ cwd: absolutePathSchema, threadId: name }))
})

/**
 * Was eine Datei hält. `model` ist bis zum ersten Lauf leer. Der Systemprompt ist keine Nachricht (G17); `system`
 * hält den des letzten Laufs nur für die Session-Details nach einem Neustart (G36), jeder Lauf baut ihn neu.
 */
export interface OllamaContext {
  model: string | null
  messages: OllamaMessage[]
  system?: string
  /** Bei einem Agenten-Turn das Gespräch, zu dem der Verlauf gehört; mit ihm verschwindet er. */
  origin?: { cwd: AbsolutePath; threadId: string }
}

type ContextRead = { value: OllamaContext } | { reason: 'missing' | 'corrupt' | 'storage' }

// Kennungen vergibt der Adapter selbst; trotzdem nie ein Pfad aus fremden Zeichen.
const safeThread = v.pipe(v.string(), v.regex(/^[A-Za-z0-9-]{1,100}$/))

export function contextStore(folder: string) {
  const fileOf = (thread: string) => (v.is(safeThread, thread) ? join(folder, `${thread}.json`) : undefined)

  async function read(thread: string): Promise<ContextRead> {
    const file = fileOf(thread)
    if (!file) return { reason: 'corrupt' }
    let raw: string
    try {
      raw = await readFile(file, 'utf8')
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : undefined
      return { reason: code === 'ENOENT' ? 'missing' : 'storage' }
    }
    const parsed = v.safeParse(stored, parsedJson(raw))
    if (!parsed.success) return { reason: 'corrupt' }
    const { model, messages, system, origin } = parsed.output
    return { value: { model, messages, ...(system !== undefined && { system }), ...(origin && { origin }) } }
  }

  async function write(thread: string, context: OllamaContext): Promise<boolean> {
    const file = fileOf(thread)
    if (!file) return false
    const temporary = `${file}.${randomUUID()}.tmp`
    try {
      await mkdir(folder, { recursive: true, mode: 0o700 })
      await writeFile(temporary, JSON.stringify({ version: VERSION, ...context }), { mode: 0o600 })
      await rename(temporary, file)
      return true
    } catch {
      await rm(temporary, { force: true }).catch(() => undefined)
      return false
    }
  }

  async function remove(thread: string): Promise<void> {
    const file = fileOf(thread)
    if (file) await rm(file, { force: true }).catch(() => undefined)
  }

  return { read, write, remove }
}

export type ContextStore = ReturnType<typeof contextStore>

/** So lange bleibt der Verlauf eines Agenten-Turns liegen; danach baut die Inbox die Session bei Bedarf neu auf. */
const TURN_KEEP_MS = 30 * 24 * 60 * 60 * 1000

interface TurnStoreOptions {
  now?: (() => number) | undefined
  /** Ob es das Gespräch der Inbox noch gibt; im Zweifel (Laufwerk fehlt) `true`. */
  conversation?: ((cwd: AbsolutePath, threadId: string) => Promise<boolean>) | undefined
}

/**
 * Der Speicher der Agenten-Turns (agent-inbox/61): wie der des Chats, räumt aber einmal je Lauf der App weg, was alt ist
 * oder zu einem gelöschten Gespräch gehört. `tidy` läuft beim Start, sonst vor dem ersten Schreiben.
 */
export function turnStore(folder: string, { now = Date.now, conversation }: TurnStoreOptions = {}) {
  const store = contextStore(folder)
  let tidied: Promise<void> | undefined

  async function gone(name: string): Promise<boolean> {
    const info = await stat(join(folder, name)).catch(() => undefined)
    if (!info?.isFile()) return false
    if (now() - info.mtimeMs > TURN_KEEP_MS) return true
    if (!conversation || !name.endsWith('.json')) return false
    const read = await store.read(name.slice(0, -'.json'.length))
    const origin = 'value' in read ? read.value.origin : undefined
    return origin !== undefined && !(await conversation(origin.cwd, origin.threadId).catch(() => true))
  }

  async function clean(): Promise<void> {
    for (const name of await readdir(folder).catch(() => []))
      if (await gone(name)) await rm(join(folder, name), { force: true }).catch(() => undefined)
  }

  const tidy = (): Promise<void> => (tidied ??= clean())
  return {
    ...store,
    tidy,
    async write(thread: string, context: OllamaContext): Promise<boolean> {
      await tidy()
      return store.write(thread, context)
    }
  }
}
