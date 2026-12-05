/**
 * Der Verlauf einer Session für die Leseansicht: ihre Nachrichten, dazwischen
 * Werkzeug-Aufrufe und Subagents als Zeilen mit Namen.
 */
import { readFile } from 'node:fs/promises'
import type { HistoryEntry } from '../../../shared/session'
import { asTyped, isObject, MARKERS, messageLine, textOf, type Json } from './transcript-lines'

/** Namen der Werkzeuge, die einen Subagent starten. */
const SUBAGENT_TOOLS = new Set(['Agent', 'Task'])

function toolEntry(block: Json): HistoryEntry | undefined {
  if (block.type !== 'tool_use' || typeof block.name !== 'string' || !block.name) return undefined
  const input = isObject(block.input) ? block.input : {}
  const kind = typeof input.subagent_type === 'string' ? input.subagent_type : undefined
  // Auch ein Werkzeug mit anderem Namen, das einen Subagent-Typ angibt.
  const subagent = SUBAGENT_TOOLS.has(block.name) || kind !== undefined
  const label = [input.description, kind].find(
    (value): value is string => typeof value === 'string' && value !== ''
  )
  return { kind: 'tool', name: subagent && label ? label : block.name, subagent }
}

/** Der ganze Verlauf. Gedanken und Ergebnisse von Werkzeugen fehlen. */
export function readHistory(text: string): HistoryEntry[] {
  const history: HistoryEntry[] = []
  for (const line of text.split('\n')) {
    const found = messageLine(line)
    if (!found) continue
    const { role, message } = found
    if (role === 'user') {
      const typed = asTyped(textOf(message.content)).trim()
      if (typed && !MARKERS.test(typed)) history.push({ kind: 'message', role, text: typed })
      continue
    }
    const blocks: unknown[] = Array.isArray(message.content) ? message.content : [message.content]
    for (const block of blocks) {
      const blockText = textOf(isObject(block) ? [block] : block).trim()
      if (blockText && !MARKERS.test(blockText)) {
        history.push({ kind: 'message', role, text: blockText })
      } else if (isObject(block)) {
        const tool = toolEntry(block)
        if (tool) history.push(tool)
      }
    }
  }
  return history
}

/** Liest den Verlauf aus einer Datei. Ist sie nicht lesbar, ist er leer. */
export async function readHistoryFile(file: string): Promise<HistoryEntry[]> {
  try {
    return readHistory(await readFile(file, 'utf8'))
  } catch {
    return []
  }
}
