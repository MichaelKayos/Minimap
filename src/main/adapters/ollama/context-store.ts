/**
 * Der volle Modellkontext je Gespräch (G10): `ollama/<threadId>.json` unter den App-Daten, mit allen Nachrichten,
 * Werkzeugaufrufen und ungekürzten Ergebnissen. Ollama hält keine Gespräche; der Speicher der Ansicht
 * (`native-sessions.json`) hält nur, was die Oberfläche zeigt. Gelesen mit Valibot, geschrieben über eine
 * temporäre Datei und Umbenennen, nie halb. Das Modell ist je Gespräch fest (G22).
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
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
  messages: v.array(message)
})

/** Was eine Datei hält. `model` ist bis zum ersten Lauf leer. Der Systemprompt steht nicht darin (G17). */
export interface OllamaContext {
  model: string | null
  messages: OllamaMessage[]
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
    return parsed.success
      ? { value: { model: parsed.output.model, messages: parsed.output.messages } }
      : { reason: 'corrupt' }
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
