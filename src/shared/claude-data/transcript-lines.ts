/**
 * Was der JSONL-Leser und der Verlauf gemeinsam aus einer Zeile lesen. Das
 * Zeilenformat ist intern und kann sich mit jedem Release ändern. Darum wird
 * jedes Feld geprüft, und alles Unbekannte wird übergangen.
 */

import { isRecord } from '../util/as-object'
import { type SessionId, sessionIdFrom } from '../brands'

export type Json = Record<string, unknown>

export function parseLine(line: string): Json | undefined {
  try {
    const value: unknown = JSON.parse(line)
    return isRecord(value) ? value : undefined
  } catch {
    return undefined
  }
}

/** Der Text einer Nachricht. Werkzeug-Aufrufe und Gedanken zählen nicht. */
export function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((block) =>
      isRecord(block) && block['type'] === 'text' && typeof block['text'] === 'string' ? block['text'] : ''
    )
    .join(' ')
}

/** Die Marke, die Claude Code einträgt, wenn der Nutzer einen Lauf abbricht (Esc), auch „… for tool use“. */
const INTERRUPTED = /^\[Request interrupted by user[^\]]*\]$/

/** Was Claude Code selbst als Nachricht einträgt, ohne dass sie jemand schrieb. */
export const MARKERS = new RegExp(`${INTERRUPTED.source}|^No response requested\\.$`)

/** Einschübe in Eingaben, die nur für das Model oder zur Ausgabe da sind. */
const HIDDEN_BLOCKS =
  /<(system-reminder|task-notification|local-command-caveat|local-command-stdout|local-command-stderr|bash-stdout|bash-stderr)>[\s\S]*?<\/\1>/g

function tagContent(text: string, tag: string): string | undefined {
  return new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(text)?.[1]
}

/** Eine Eingabe so, wie der Nutzer sie getippt hat. */
export function asTyped(text: string): string {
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
  if (entry['isSidechain'] || entry['isMeta'] || entry['isCompactSummary']) return true
  if (entry['isVisibleInTranscriptOnly']) return true
  // Meldungen anderer Sessions und Aufgaben stehen als Eingabe im Transkript.
  const kind = isRecord(entry['origin']) ? entry['origin']['kind'] : undefined
  return typeof kind === 'string' && kind !== 'human'
}

/**
 * Die ID, unter der die Unterhaltung weitergeführt wird, wenn die Zeile das
 * sagt. `/bg` und `←` hängen so eine Zeile an das alte Transkript.
 */
export function continuationLine(line: string): SessionId | undefined {
  // Fast keine Zeile ist eine solche. So bleiben die großen ungeparst.
  if (!line.includes('"continued-in"')) return undefined
  const entry = parseLine(line)
  if (entry?.['type'] !== 'continued-in') return undefined
  return sessionIdFrom(entry['continuedInSessionId'])
}

/** Alle Texte in einem Wert, auch verschachtelt. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(stringsIn)
  if (isRecord(value)) return Object.values(value).flatMap(stringsIn)
  return []
}

/** Der Ordner eines Jobs, `jobs/<kurze ID>/tmp`, unter macOS, Linux und Windows. */
const JOB_FOLDER = /[\\/]jobs[\\/]([\da-f]{8})[\\/]tmp\b/i

/**
 * Die kurze ID des Jobs von `claude --bg`, wenn die Zeile der Prompt-Schnappschuss
 * ist, der seinen Ordner nennt. Er steht am Anfang jedes Transkripts im
 * Hintergrund, auch nach `/clear`. Nur so verbindet ein Transkript seinen Job.
 */
export function jobOfLine(line: string): string | undefined {
  // Fast keine Zeile ist eine solche. So bleiben die großen ungeparst.
  if (!line.includes('"prompt_snapshot"')) return undefined
  const entry = parseLine(line)
  const attachment = entry?.['type'] === 'attachment' ? entry['attachment'] : undefined
  if (!isRecord(attachment) || attachment['type'] !== 'prompt_snapshot') return undefined
  for (const text of stringsIn(attachment['systemPrompt'])) {
    const found = JOB_FOLDER.exec(text)?.[1]
    if (found) return found.toLowerCase()
  }
  return undefined
}

/** Eine Zeile des Gesprächs: wer sprach, und die Nachricht darin. */
interface MessageLine {
  role: 'user' | 'assistant'
  message: Json
  /** Der Wert des Feldes `entrypoint`, ungeprüft. */
  entrypoint: unknown
  /** Der Ordner, in dem Claude Code gerade arbeitet, ungeprüft. */
  cwd: unknown
  /** Die Zeile stammt aus einer Session im Hintergrund (`claude --bg`). */
  background: boolean
  /** Wann die Zeile entstand, in Millisekunden seit 1970; `NaN`, wenn sie es nicht sagt. */
  at: number
}

/**
 * Wie ein Zug mit dieser Zeile endet, von hinten gelesen: `interrupted` bei der
 * Marke des Abbruchs, sonst `other`. Eine Eingabe ohne Text (etwa ein
 * Werkzeug-Ergebnis) sagt nichts: `undefined`, die Zeile davor entscheidet.
 */
export function turnEnd({ role, message }: MessageLine): 'interrupted' | 'other' | undefined {
  if (role === 'assistant') return 'other'
  const typed = asTyped(textOf(message['content'])).trim()
  if (!typed) return undefined
  return INTERRUPTED.test(typed) ? 'interrupted' : 'other'
}

/** Die Nachricht einer Zeile. Zeilen, die nicht zum Gespräch gehören, fehlen. */
export function messageLine(line: string): MessageLine | undefined {
  const entry = parseLine(line)
  if (!entry || (entry['type'] !== 'user' && entry['type'] !== 'assistant') || isHidden(entry)) {
    return undefined
  }
  return {
    role: entry['type'],
    message: isRecord(entry['message']) ? entry['message'] : {},
    entrypoint: entry['entrypoint'],
    cwd: entry['cwd'],
    background: entry['sessionKind'] === 'bg',
    at: typeof entry['timestamp'] === 'string' ? Date.parse(entry['timestamp']) : NaN
  }
}
