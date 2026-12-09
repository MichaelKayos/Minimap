/**
 * Was der JSONL-Leser und der Verlauf gemeinsam aus einer Zeile lesen. Das
 * Zeilenformat ist intern und kann sich mit jedem Release ändern. Darum wird
 * jedes Feld geprüft, und alles Unbekannte wird übergangen.
 */

export type Json = Record<string, unknown>

export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseLine(line: string): Json | undefined {
  try {
    const value: unknown = JSON.parse(line)
    return isObject(value) ? value : undefined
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
      isObject(block) && block['type'] === 'text' && typeof block['text'] === 'string' ? block['text'] : ''
    )
    .join(' ')
}

/** Was Claude Code selbst als Nachricht einträgt, ohne dass sie jemand schrieb. */
export const MARKERS = /^(\[Request interrupted by user[^\]]*\]|No response requested\.)$/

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
  const kind = isObject(entry['origin']) ? entry['origin']['kind'] : undefined
  return typeof kind === 'string' && kind !== 'human'
}

/**
 * Die ID, unter der die Unterhaltung weitergeführt wird, wenn die Zeile das
 * sagt. `/bg` und `←` hängen so eine Zeile an das alte Transkript.
 */
export function continuationLine(line: string): string | undefined {
  // Fast keine Zeile ist eine solche. So bleiben die großen ungeparst.
  if (!line.includes('"continued-in"')) return undefined
  const entry = parseLine(line)
  if (entry?.['type'] !== 'continued-in') return undefined
  const id = entry['continuedInSessionId']
  return typeof id === 'string' && id ? id : undefined
}

/** Eine Zeile des Gesprächs: wer sprach, und die Nachricht darin. */
interface MessageLine {
  role: 'user' | 'assistant'
  message: Json
  /** Der Wert des Feldes `entrypoint`, ungeprüft. */
  entrypoint: unknown
}

/** Die Nachricht einer Zeile. Zeilen, die nicht zum Gespräch gehören, fehlen. */
export function messageLine(line: string): MessageLine | undefined {
  const entry = parseLine(line)
  if (!entry || (entry['type'] !== 'user' && entry['type'] !== 'assistant') || isHidden(entry)) {
    return undefined
  }
  return {
    role: entry['type'],
    message: isObject(entry['message']) ? entry['message'] : {},
    entrypoint: entry['entrypoint']
  }
}
