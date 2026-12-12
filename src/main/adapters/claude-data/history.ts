/**
 * Der Verlauf einer Session für die Leseansicht: ihre Nachrichten, dazwischen
 * Werkzeug-Aufrufe und Subagents als Zeilen mit Namen.
 */
import { readFile, type FileHandle } from 'node:fs/promises'
import type { HistoryEntry } from '../../../shared/session'
import { asTyped, MARKERS, messageLine, textOf, type Json } from '../../../shared/claude-data/transcript-lines'
import { isRecord } from '../../../shared/util/as-object'

/** Namen der Werkzeuge, die einen Subagent starten. */
const SUBAGENT_TOOLS = new Set(['Agent', 'Task'])

function toolEntry(block: Json): HistoryEntry | undefined {
  if (block['type'] !== 'tool_use' || typeof block['name'] !== 'string' || !block['name']) return undefined
  const input = isRecord(block['input']) ? block['input'] : {}
  const kind = typeof input['subagent_type'] === 'string' ? input['subagent_type'] : undefined
  // Auch ein Werkzeug mit anderem Namen, das einen Subagent-Typ angibt.
  const subagent = SUBAGENT_TOOLS.has(block['name']) || kind !== undefined
  const label = [input['description'], kind].find((value): value is string => typeof value === 'string' && value !== '')
  return { kind: 'tool', name: subagent && label ? label : block['name'], subagent }
}

/** Der ganze Verlauf. Gedanken und Ergebnisse von Werkzeugen fehlen. */
export function readHistory(text: string): HistoryEntry[] {
  const history: HistoryEntry[] = []
  for (const line of text.split('\n')) {
    const found = messageLine(line)
    if (found) history.push(...entriesOf(found))
  }
  return history
}

/** Die Zeilen eines Beitrags: das Getippte, bei einer Antwort jeder Block. */
function entriesOf({ role, message }: NonNullable<ReturnType<typeof messageLine>>): HistoryEntry[] {
  if (role === 'user') {
    const typed = asTyped(textOf(message['content'])).trim()
    return typed && !MARKERS.test(typed) ? [{ kind: 'message', role, text: typed }] : []
  }
  const blocks: unknown[] = Array.isArray(message['content']) ? message['content'] : [message['content']]
  return blocks.flatMap((block) => assistantEntry(block) ?? [])
}

/** Ein Block einer Antwort: Text, sonst ein Werkzeug-Aufruf. */
function assistantEntry(block: unknown): HistoryEntry | undefined {
  const blockText = textOf(isRecord(block) ? [block] : block).trim()
  if (blockText && !MARKERS.test(blockText)) return { kind: 'message', role: 'assistant', text: blockText }
  return isRecord(block) ? toolEntry(block) : undefined
}

/** Liest den Verlauf aus einer Datei. Ist sie nicht lesbar, ist er leer. */
export async function readHistoryFile(file: string | FileHandle): Promise<HistoryEntry[]> {
  try {
    return readHistory(await readFile(file, 'utf8'))
  } catch {
    return []
  }
}
