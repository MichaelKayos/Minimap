/**
 * Teil des JSONL-Lesers: welche Sessions eine Session mit `claude --bg` gestartet
 * hat. Das Transkript hält den Aufruf (`tool_use` von Bash oder PowerShell) und
 * die Antwort (`tool_result`) mit Zeilen wie `backgrounded · b2818665 · name`.
 * Die acht Hex-Ziffern sind der Anfang der ID der gestarteten Session. Das
 * Format ist intern und kann sich mit jedem Release ändern.
 */
import { open } from 'node:fs/promises'
import type { StartedSession } from '../../ports/claude-data'
import { isObject, parseLine, type Json } from './transcript-lines'

export type { StartedSession } from '../../ports/claude-data'

/** Ruft der Befehl `claude` mit `--bg` auf? `cat bg.stdout.txt` zählt nicht. */
const BG_COMMAND = /(?:^|[\s;&|(])claude(?:\.exe)?\b[^\n]*\s--bg\b/
const SHELL_TOOLS = new Set(['Bash', 'PowerShell'])
const BACKGROUNDED = /^[ \t]*backgrounded\W+([0-9a-f]{8})(?![\w-])/gim
/** So viele offene Aufrufe merkt sich ein Lauf. Ältere fallen weg. */
const COMMANDS_KEPT = 500

/** Die Aufrufe, deren Antwort noch aussteht, nach `tool_use`-ID, mit ihrer Zeit. */
export type StartScan = Map<string, number | undefined>

export function newStartScan(): StartScan {
  return new Map()
}

function timeOf(entry: Json): number | undefined {
  const parsed = typeof entry.timestamp === 'string' ? Date.parse(entry.timestamp) : NaN
  return Number.isFinite(parsed) ? parsed : undefined
}

function blocksOf(entry: Json): Json[] {
  const message = entry.message
  const content = isObject(message) ? message.content : undefined
  return Array.isArray(content) ? content.filter(isObject) : []
}

function rememberCommands(entry: Json, scan: StartScan): void {
  for (const block of blocksOf(entry)) {
    const { id, name, input } = block
    if (block.type !== 'tool_use' || typeof id !== 'string' || typeof name !== 'string') continue
    const command = isObject(input) ? input.command : undefined
    if (!SHELL_TOOLS.has(name) || typeof command !== 'string' || !BG_COMMAND.test(command)) continue
    scan.set(id, timeOf(entry))
    if (scan.size > COMMANDS_KEPT) scan.delete(scan.keys().next().value!)
  }
}

function resultText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((part) => (isObject(part) && typeof part.text === 'string' ? part.text : ''))
    .join('\n')
}

function attachIdsIn(text: string): string[] {
  return [...text.replaceAll('\r', '').matchAll(BACKGROUNDED)].map((match) => match[1]!.toLowerCase())
}

function startsOfResults(entry: Json, scan: StartScan): StartedSession[] {
  const resultAt = timeOf(entry)
  return blocksOf(entry).flatMap((block) => {
    const id = block.tool_use_id
    if (block.type !== 'tool_result' || typeof id !== 'string' || !scan.has(id)) return []
    const commandAt = scan.get(id)
    scan.delete(id)
    return attachIdsIn(resultText(block.content)).map((attachId) => ({ attachId, commandAt, resultAt }))
  })
}

/**
 * Die Starts, die `text` meldet. `scan` merkt Aufrufe über mehrere Aufrufe der
 * Funktion hinweg, denn die Antwort kann in einem späteren Ausschnitt stehen.
 * Zeilen, die kein JSON sind, etwa eine angeschnittene erste, gelten nicht.
 */
export function collectStarts(text: string, scan: StartScan): StartedSession[] {
  const starts: StartedSession[] = []
  for (const line of text.split('\n')) {
    // Fast keine Zeile ist eine solche. So bleiben die großen ungeparst.
    if (!line.includes('--bg') && !line.includes('backgrounded')) continue
    const entry = parseLine(line)
    if (!entry) continue
    if (entry.type === 'assistant') rememberCommands(entry, scan)
    else if (entry.type === 'user') starts.push(...startsOfResults(entry, scan))
  }
  return starts
}

const CHUNK_BYTES = 1024 * 1024

/**
 * Liest ein Transkript fortlaufend (wie `followEndings`): Jeder Aufruf liest nur,
 * was seit dem letzten dazukam, und liefert alle bisher gefundenen Starts. Ist
 * die Datei nicht lesbar, bleibt der bisherige Stand.
 */
export function followStarts(file: string): () => Promise<StartedSession[]> {
  let starts: StartedSession[] = []
  let scan = newStartScan()
  /** So weit ist die Datei gelesen, immer bis hinter eine ganze Zeile. */
  let offset = 0

  async function readOn(): Promise<void> {
    const handle = await open(file, 'r')
    try {
      const { size } = await handle.stat()
      if (size < offset) {
        offset = 0
        starts = []
        scan = newStartScan()
      }
      let length = CHUNK_BYTES
      while (offset < size) {
        const buffer = Buffer.alloc(Math.min(length, size - offset))
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset)
        const end = buffer.subarray(0, bytesRead).lastIndexOf('\n') + 1
        if (end) {
          starts.push(...collectStarts(buffer.toString('utf8', 0, end), scan))
          offset += end
          length = CHUNK_BYTES
        } else if (bytesRead === buffer.length && offset + bytesRead < size) {
          // Die Zeile ist länger als der Ausschnitt.
          length *= 2
        } else break
      }
    } finally {
      await handle.close()
    }
  }

  let reading = Promise.resolve()
  return () => {
    // Nacheinander, sonst läsen zwei Aufrufe dieselbe Stelle.
    reading = reading.then(readOn).catch(() => {})
    return reading.then(() => [...starts])
  }
}

/** So viel liest die App höchstens für die erste Zeile eines Transkripts. */
const FIRST_LINE_BYTES = 64 * 1024

/**
 * Aus welcher Session diese gestartet wurde, nach der ersten Zeile ihres
 * Transkripts: `{"type":"derived-from","sessions":[{"id":…,"via":"launch"}]}`.
 * So vermerkt Claude Code etwa Starts mit `start_session` der Desktop-App. Mehrere
 * Einträge `launch` nennen die startende Session und ihre früheren IDs (vor
 * `/clear`), die heutige zuerst. Das Format ist intern (beobachtet mit 2.1.x).
 */
export function launchedFromIn(line: string): string | undefined {
  if (!line.includes('derived-from')) return undefined
  const entry = parseLine(line)
  if (!entry || entry.type !== 'derived-from' || !Array.isArray(entry.sessions)) return undefined
  const launch = entry.sessions.find((source) => isObject(source) && source.via === 'launch' && typeof source.id === 'string')
  return isObject(launch) ? (launch.id as string) : undefined
}

/**
 * Liest die erste Zeile eines Transkripts. `complete` ist falsch, solange sie noch
 * nicht ganz geschrieben ist: Dann darf das Ergebnis nicht im Speicher bleiben.
 */
export async function readLaunchedFrom(file: string): Promise<{ from?: string | undefined; complete: boolean }> {
  const handle = await open(file, 'r')
  try {
    const buffer = Buffer.alloc(FIRST_LINE_BYTES)
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
    const end = buffer.subarray(0, bytesRead).indexOf('\n')
    // Länger als der Ausschnitt ist keine Zeile `derived-from`: Dann gibt es keine.
    if (end < 0) return { complete: bytesRead === buffer.length }
    return { from: launchedFromIn(buffer.toString('utf8', 0, end)), complete: true }
  } finally {
    await handle.close()
  }
}
