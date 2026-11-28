/**
 * JSONL-Leser: liest aus Transkripten, was die Kachel zeigt. Das Zeilenformat
 * ist intern und kann sich mit jedem Release ändern. Darum liest er nur wenige
 * Felder, prüft jedes davon und übergeht alles, was er nicht versteht.
 */
import { open } from 'node:fs/promises'

export interface TranscriptSummary {
  model?: string
  lastMessage?: string
}

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseLine(line: string): Json | undefined {
  try {
    const value: unknown = JSON.parse(line)
    return isObject(value) ? value : undefined
  } catch {
    return undefined
  }
}

/** Der Text einer Nachricht. Werkzeug-Aufrufe und Gedanken zählen nicht. */
function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((block) =>
      isObject(block) && block.type === 'text' && typeof block.text === 'string' ? block.text : ''
    )
    .join(' ')
}

/** Was Claude Code selbst als Nachricht einträgt, ohne dass sie jemand schrieb. */
const MARKERS = /^(\[Request interrupted by user[^\]]*\]|No response requested\.)$/

/** Einschübe in Eingaben, die nur für das Model oder zur Ausgabe da sind. */
const HIDDEN_BLOCKS =
  /<(system-reminder|task-notification|local-command-caveat|local-command-stdout|local-command-stderr|bash-stdout|bash-stderr)>[\s\S]*?<\/\1>/g

function tagContent(text: string, tag: string): string | undefined {
  return new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(text)?.[1]
}

/** Eine Eingabe so, wie der Nutzer sie getippt hat. */
function asTyped(text: string): string {
  const start = text.trimStart()
  if (start.startsWith('<command-name>') || start.startsWith('<command-message>')) {
    const name = tagContent(start, 'command-name')
    if (name) return `${name} ${tagContent(start, 'command-args') ?? ''}`
  }
  if (start.startsWith('<bash-input>')) {
    const command = tagContent(start, 'bash-input')
    if (command) return `! ${command}`
  }
  return text.replace(HIDDEN_BLOCKS, ' ')
}

/** Zeilen, die nicht zum Gespräch der Session selbst gehören. */
function isHidden(entry: Json): boolean {
  if (entry.isSidechain || entry.isMeta || entry.isCompactSummary) return true
  if (entry.isVisibleInTranscriptOnly) return true
  // Meldungen anderer Sessions und Aufgaben stehen als Eingabe im Transkript.
  const kind = isObject(entry.origin) ? entry.origin.kind : undefined
  return typeof kind === 'string' && kind !== 'human'
}

const MAX_MESSAGE_LENGTH = 300

/** Der Text als eine Zeile, höchstens so lang, wie eine Kachel ihn zeigen kann. */
function shorten(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > MAX_MESSAGE_LENGTH ? `${line.slice(0, MAX_MESSAGE_LENGTH)}…` : line
}

export function summarizeTranscript(text: string): TranscriptSummary {
  const summary: TranscriptSummary = {}
  // Von hinten, denn gesucht ist jeweils das Letzte.
  const lines = text.split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    if (summary.model && summary.lastMessage) break
    const entry = parseLine(lines[i]!)
    if (!entry || (entry.type !== 'user' && entry.type !== 'assistant') || isHidden(entry)) continue
    const message = isObject(entry.message) ? entry.message : {}
    // „<synthetic>“ steht an Zeilen, die Claude Code ohne Model erzeugt hat.
    const { model } = message
    if (entry.type === 'assistant' && typeof model === 'string' && model !== '<synthetic>') {
      summary.model ??= model || undefined
    }
    const raw = textOf(message.content)
    const messageText = shorten(entry.type === 'user' ? asTyped(raw) : raw)
    if (messageText && !MARKERS.test(messageText)) summary.lastMessage ??= messageText
  }
  return summary
}

const FIRST_TAIL_BYTES = 64 * 1024

/**
 * Liest von einer Transkript-Datei nur so viel vom Ende, wie nötig ist, denn
 * Transkripte werden groß. Ist die Datei nicht lesbar, fehlen alle Angaben.
 */
export async function readTranscriptSummary(file: string): Promise<TranscriptSummary> {
  try {
    const handle = await open(file, 'r')
    try {
      const { size } = await handle.stat()
      for (let length = FIRST_TAIL_BYTES; ; length *= 8) {
        const start = Math.max(0, size - length)
        const buffer = Buffer.alloc(size - start)
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, start)
        // Eine angeschnittene erste Zeile ist kein JSON und wird übergangen.
        const summary = summarizeTranscript(buffer.toString('utf8', 0, bytesRead))
        if (start === 0 || (summary.model && summary.lastMessage)) return summary
      }
    } finally {
      await handle.close()
    }
  } catch {
    return {}
  }
}
