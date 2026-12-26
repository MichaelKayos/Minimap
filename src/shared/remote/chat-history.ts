/** Der Verlauf eines nativen Chats fürs Handy, in der Form eines Transkripts (remote-control/09, 28). */
import type { NativeEvent } from '../sessions/native-session'
import type { Messages } from '../i18n'
import { messages } from '../i18n/current'
import { handoverTask } from '../prompts/handover'
import { ideaTask } from '../prompts/idea'
import type { PromptTextOf } from '../prompts/text-of'
import type { HistoryEntry } from '../session'
import { imageNameOf } from '../sessions/native-context'
import { toolTarget } from '../sessions/tool-target'
import { withoutFullPaths } from './history-page'

interface Turn {
  prompt: string
  events: readonly NativeEvent[]
  references?: readonly { readonly kind: string; readonly name?: string }[] | undefined
}
/** Vom Chat genügen sein Ordner und seine Beiträge. */
interface Item {
  entry: { cwd: string; conversation: { history: readonly Turn[] } }
}
type Tool = Extract<NativeEvent, { kind: 'tool' }>['tool']

/** Bei einem anderen Werkzeug steht im Ziel sein Name, sonst Inhalt wie der Text einer Frage. */
const toolName = /^\w+_[\w-]+$/

/** Name und Ziel eines Aufrufs, maskiert und gekürzt. Seine Ausgabe bleibt am Rechner. */
function toolEntry({ action, exploration, target }: Tool, cwd: string): HistoryEntry {
  const { nativeChat, nativeExecution } = messages()
  const word = exploration === 'search' ? nativeExecution.search : nativeChat.tool[action]
  const entry = { kind: 'tool', name: word, subagent: false } as const
  if (target === undefined) return entry
  if (action === 'other') return toolName.test(target) ? { ...entry, name: target } : entry
  if (action === 'command') {
    const command = toolTarget({ command: target }, cwd)
    return { ...entry, target: command && withoutFullPaths(command) }
  }
  const field = exploration === 'search' ? 'pattern' : 'file_path'
  return { ...entry, target: toolTarget({ [field]: target }, cwd) }
}

/** Die Worte des Nutzers in einer ersten Nachricht, ohne was Minimap dahinter schrieb. */
const taskOf = (prompt: string, text: PromptTextOf): string => ideaTask(handoverTask(prompt, text), text)

/** Ein Auftrag mit allem, was darauf folgte: nachgereichte Nachrichten, Antworten und Werkzeuge. */
function turnRows({ prompt, events, references = [] }: Turn, cwd: string, promptText: PromptTextOf): HistoryEntry[] {
  /** Ein Aufruf kann mehrere Dateien nennen: Er steht als Gruppe an der Stelle, an der er begann. */
  const rows: (HistoryEntry | HistoryEntry[])[] = []
  function say(role: 'user' | 'assistant', text: string): void {
    const last = rows.at(-1)
    if (role === 'assistant' && last && 'role' in last && last.role === role) last.text += text
    else rows.push({ kind: 'message', role, text })
  }
  const images = references.filter((ref) => imageNameOf(ref) !== undefined).length
  const files = references.flatMap((ref) =>
    ref.kind === 'attachment' && ref.name !== undefined && imageNameOf(ref) === undefined ? [ref.name] : []
  )
  rows.push({
    kind: 'message',
    role: 'user',
    text: taskOf(prompt, promptText),
    ...(images && { images }),
    ...(files.length && { files })
  })
  const calls = new Map<string, { status: Tool['status']; entries: HistoryEntry[]; targets: Set<string | undefined> }>()
  function use(tool: Tool): void {
    const { actionId, status, target } = tool
    let call = calls.get(actionId)
    if (!call) {
      call = { status, entries: [], targets: new Set() }
      calls.set(actionId, call)
      rows.push(call.entries)
    }
    // Der neue Stand nennt seine Dateien noch einmal, vielleicht in anderer Schreibweise.
    if (call.status !== status) {
      call.status = status
      call.entries.length = 0
      call.targets.clear()
    }
    if (call.targets.has(target)) return
    call.targets.add(target)
    call.entries.push(toolEntry(tool, tool.cwd ?? cwd))
  }
  for (const event of events) {
    if (event.kind === 'text-delta') say('assistant', event.text)
    if (event.kind === 'steered') say('user', event.text)
    if (event.kind === 'tool') use(event.tool)
  }
  return rows.flat()
}

/**
 * Was aus einem Auftrag schon wurde: Ein laufender Chat liest das Handy mehrmals je Sekunde, seine früheren Aufträge
 * ändern sich dabei nicht. `texts`: die Texte der Sprache, in der es dasteht.
 */
const known = new WeakMap<Turn, { events: number; texts: Messages; rows: HistoryEntry[] }>()

/** Aufträge, nachgereichte Nachrichten, Antworten und Werkzeuge. */
export function chatHistory({ entry }: Item, promptText: PromptTextOf): HistoryEntry[] {
  const texts = messages()
  return entry.conversation.history.flatMap((turn) => {
    const events = turn.events.length
    const before = known.get(turn)
    if (before?.events === events && before.texts === texts) return before.rows
    const rows = turnRows(turn, entry.cwd, promptText)
    known.set(turn, { events, texts, rows })
    return rows
  })
}
