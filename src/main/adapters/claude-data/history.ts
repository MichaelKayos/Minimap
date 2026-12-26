/**
 * Der Verlauf einer Session für die Leseansicht: ihre Nachrichten, dazwischen
 * Werkzeug-Aufrufe und Subagents als Zeilen mit Namen.
 */
import type { HistoryRead } from '../../ports/agent-session-data'
import type { FileHandle } from 'node:fs/promises'
import type { HistoryEntry } from '../../../shared/session'
import { asTyped, MARKERS, messageLine, textOf, type Json } from '../../../shared/claude-data/transcript-lines'
import { isRecord } from '../../../shared/util/as-object'
import { readWholeLines } from './follow-lines'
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

/** Sammelt den Verlauf Stück für Stück. Gedanken und Ergebnisse von Werkzeugen fehlen. */
function collectHistory() {
  const history: HistoryEntry[] = []
  // Der Ordner der ersten Zeile: Die Session kann später in einen anderen wechseln, die Pfade sollen vergleichbar bleiben.
  let cwd: string | undefined
  const questions = openQuestions()
  return {
    take(text: string): void {
      for (const line of text.split('\n')) {
        const found = messageLine(line)
        questions.line(line, found)
        if (!found) continue
        if (typeof found.cwd === 'string') cwd ??= found.cwd
        history.push(...entriesOf(found, cwd, questions))
      }
    },
    snapshot: () => questions.attach(history)
  }
}

/** Der ganze Verlauf eines Textes; eine offene Frage steht an ihrem Aufruf. */
export function readHistory(text: string): HistoryEntry[] {
  const collected = collectHistory()
  collected.take(text)
  return collected.snapshot()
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

/** So viel vor der Lesestelle zeigt, ob die Datei seitdem nur wuchs. */
const TRACE_BYTES = 64

/**
 * Liest den Verlauf einer Datei fortlaufend (remote-control/53): Jeder Aufruf liest nur, was seit dem letzten dazukam.
 * Ein Transkript wird über 100 MB groß und wächst mit jedem Schritt des Agenten. Wurde es neu geschrieben, beginnt der
 * Leser von vorn. Ist die Datei nicht lesbar, ist der Verlauf leer.
 */
export function followHistory(): (handle: FileHandle) => Promise<HistoryRead> {
  let collected = collectHistory()
  let offset = 0
  let trace = Buffer.alloc(0)

  async function before(handle: FileHandle): Promise<Buffer<ArrayBuffer>> {
    const length = Math.min(offset, TRACE_BYTES)
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, offset - length)
    return buffer.subarray(0, bytesRead)
  }
  function restart(): void {
    collected = collectHistory()
    offset = 0
    trace = Buffer.alloc(0)
  }
  async function readOn(handle: FileHandle): Promise<HistoryRead> {
    try {
      const { size } = await handle.stat()
      if (size < offset || !trace.equals(await before(handle))) restart()
      offset = await readWholeLines(handle, offset, size, (text) => collected.take(text))
      trace = await before(handle)
      return { value: collected.snapshot() }
    } catch {
      // Ein Teil kann schon gesammelt sein: Der nächste Versuch beginnt von vorn.
      restart()
      return { reason: 'unreadable' }
    }
  }

  let reading: Promise<unknown> = Promise.resolve()
  return (handle) => {
    // Nacheinander, sonst läsen zwei Aufrufe dieselbe Stelle.
    const next = reading.then(() => readOn(handle))
    reading = next
    return next
  }
}
