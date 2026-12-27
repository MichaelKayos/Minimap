/**
 * Der Verlauf einer Session für die Leseansicht: ihre Nachrichten, dazwischen
 * Werkzeug-Aufrufe und Subagents als Zeilen mit Namen.
 */
import type { HistoryRead } from '../../ports/agent-session-data'
import { readFile, type FileHandle } from 'node:fs/promises'
import type { HistoryEntry } from '../../../shared/session'
import { asTyped, MARKERS, messageLine, textOf, type Json } from '../../../shared/claude-data/transcript-lines'
import { isRecord } from '../../../shared/util/as-object'
import { openQuestions } from './open-question'
import { toolTarget } from '../../../shared/sessions/tool-target'

/** Namen der Werkzeuge, die einen Subagent starten. */
const SUBAGENT_TOOLS = new Set(['Agent', 'Task'])

type ToolEntry = Extract<HistoryEntry, { kind: 'tool' }>

function toolEntry(block: Json, cwd: string | undefined): ToolEntry | undefined {
  if (block['type'] !== 'tool_use' || typeof block['name'] !== 'string' || !block['name']) return undefined
  const input = isRecord(block['input']) ? block['input'] : {}
  const kind = typeof input['subagent_type'] === 'string' ? input['subagent_type'] : undefined
  // Auch ein Werkzeug mit anderem Namen, das einen Subagent-Typ angibt.
  const subagent = SUBAGENT_TOOLS.has(block['name']) || kind !== undefined
  const label = [input['description'], kind].find((value): value is string => typeof value === 'string' && value !== '')
  if (subagent) return { kind: 'tool', name: label ?? block['name'], subagent }
  const target = toolTarget(input, cwd)
  return { kind: 'tool', name: block['name'], subagent, ...(target ? { target } : {}) }
}

/** Der ganze Verlauf. Gedanken und Ergebnisse von Werkzeugen fehlen; eine offene Frage steht an ihrem Aufruf. */
export function readHistory(text: string): HistoryEntry[] {
  const history: HistoryEntry[] = []
  // Der Ordner der ersten Zeile: Die Session kann später in einen anderen wechseln, die Pfade sollen vergleichbar bleiben.
  let cwd: string | undefined
  const questions = openQuestions()
  for (const line of text.split('\n')) {
    const found = messageLine(line)
    questions.line(line, found)
    if (!found) continue
    if (typeof found.cwd === 'string') cwd ??= found.cwd
    history.push(...entriesOf(found, cwd, questions))
  }
  questions.attach()
  return history
}

/** Die Zeilen eines Beitrags: das Getippte, bei einer Antwort jeder Block. */
function entriesOf(
  { role, message }: NonNullable<ReturnType<typeof messageLine>>,
  cwd: string | undefined,
  questions: ReturnType<typeof openQuestions>
): HistoryEntry[] {
  if (role === 'user') {
    const typed = asTyped(textOf(message['content'])).trim()
    return typed && !MARKERS.test(typed) ? [{ kind: 'message', role, text: typed }] : []
  }
  const blocks: unknown[] = Array.isArray(message['content']) ? message['content'] : [message['content']]
  return blocks.flatMap((block) => {
    const entry = assistantEntry(block, cwd)
    if (entry?.kind === 'tool' && isRecord(block)) questions.call(message, block, entry)
    return entry ?? []
  })
}

/** Ein Block einer Antwort: Text, sonst ein Werkzeug-Aufruf. */
function assistantEntry(block: unknown, cwd: string | undefined): HistoryEntry | undefined {
  const blockText = textOf(isRecord(block) ? [block] : block).trim()
  if (blockText && !MARKERS.test(blockText)) return { kind: 'message', role: 'assistant', text: blockText }
  return isRecord(block) ? toolEntry(block, cwd) : undefined
}

/** Liest den Verlauf aus einer Datei. Ist sie nicht lesbar, ist er leer. */
export async function readHistoryFile(file: string | FileHandle): Promise<HistoryRead> {
  try {
    return { value: readHistory(await readFile(file, 'utf8')) }
  } catch {
    return { reason: 'unreadable' }
  }
}
