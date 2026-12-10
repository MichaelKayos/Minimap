/**
 * Die reinen Teile des Adapters „Claude-CLI“: Argumente für `claude` und das
 * Lesen seiner Ausgabe, ohne Prozess und ohne Node. Aufgezeichnete Ausgaben
 * einer echten CLI liegen unter `fixtures/claude-cli/<Version>/` im Wurzelordner. Was `claude`
 * startet, steht in `src/main/adapters/claude-cli/`.
 */
import { Failed } from '../failure'
import type { Messages } from '../i18n'
import type { NewSessionChoices, NewSessionRequest } from '../new-session'
import { stripVTControlCharacters } from '../terminal/vt-control'

/** Die volle ID einer Session, wie sie `claude agents` und die Transkripte nennen. */
export type SessionId = string & { readonly __brand: 'SessionId' }
/** Die kurze ID für `claude attach`, `stop` und `rm`. Wer sie hat, hat sie geprüft. */
export type AttachId = string & { readonly __brand: 'AttachId' }

export interface ShellResult {
  stdout: string
  stderr: string
  exitCode: number
}

/** Ein Eintrag aus `claude agents --json`. Was die CLI nicht verlässlich liefert, bleibt `unknown`. */
export interface ListedAgent {
  sessionId: SessionId
  /** Die ID für `claude attach`, nur bei Sessions im Hintergrund. */
  attachId?: AttachId | undefined
  cwd?: unknown
  name?: unknown
  startedAt?: unknown
  pid?: unknown
  kind?: unknown
  /** `busy`, `waiting` oder `idle`, nur solange der Prozess lebt. */
  status?: unknown
  /** Nur im Hintergrund: `working`, `blocked`, `done`, `stopped`, `failed`, auch ohne Prozess. */
  state?: unknown
  /** Worauf sie wartet, etwa `permission prompt`. Nur bei `waiting`. */
  waitingFor?: unknown
}

/** Was gestartet wird. Beim Schnellstart gibt es weder Namen noch Nachricht. */
export type StartInput = NewSessionChoices & Partial<Pick<NewSessionRequest, 'name' | 'prompt'>>

/** So nennen Meldungen die Befehle. */
export const commandNames = {
  list: 'claude agents --json',
  attachHelp: 'claude attach --help',
  start: 'claude --bg',
  resume: 'claude --bg --resume',
  stop: 'claude stop'
} as const

/**
 * Interaktiv gestartet zeigt Claude Code damit den Hinweis zu `bypassPermissions`,
 * den `--bg` nur verlangt, aber nie selbst zeigt (Claude Code 2.1.337).
 */
export const bypassDisclaimerArguments: readonly string[] = ['--dangerously-skip-permissions']

/**
 * Eine kurze ID enthält weder Leerzeichen noch sonstige Sonderzeichen und
 * beginnt nicht mit „-“: Sonst wäre sie ein Schalter.
 */
export function attachIdFrom(value: unknown): AttachId | undefined {
  return typeof value === 'string' && /^\w[\w-]*$/.test(value) ? (value as AttachId) : undefined
}

// --- Lesen der Ausgabe ------------------------------------------------------

/** `claude agents --json`: eine Liste. Einträge ohne volle ID fallen weg. */
export function parseAgents(output: string, text: Messages): ListedAgent[] {
  return readAgents(output, text).agents
}

/** Wie `parseAgents`, dazu die Zahl der Einträge, die dabei wegfielen (für das Protokoll, ohne Inhalt). */
export function readAgents(output: string, text: Messages): { agents: ListedAgent[]; unreadable: number } {
  const data: unknown = JSON.parse(output)
  if (!Array.isArray(data)) throw new Error(text.failures.common.agentsNoList)
  const agents = data.flatMap((entry: unknown): ListedAgent[] => {
    if (typeof entry !== 'object' || entry === null) return []
    const { sessionId, id, cwd, name, startedAt, pid, kind, status, state, waitingFor } = entry as Record<
      string,
      unknown
    >
    if (typeof sessionId !== 'string') return []
    return [
      {
        sessionId: sessionId as SessionId,
        attachId: attachIdFrom(id),
        cwd,
        name,
        startedAt,
        pid,
        kind,
        status,
        state,
        waitingFor
      }
    ]
  })
  return { agents, unreadable: data.length - agents.length }
}

/** Die Zahl aus der Ausgabe von `claude --version` (`2.1.341 (Claude Code)`), sonst nichts. */
export function versionOf(output: string): string | undefined {
  return /^\s*(\d+\.\d+\.\d+[\w.+-]*)/.exec(output)?.[1]
}

/** Ob `claude agents --json` eine Liste geliefert hat. */
export function isAgentList(output: string): boolean {
  try {
    return Array.isArray(JSON.parse(output))
  } catch {
    return false
  }
}

/**
 * Ob die Hilfe zu `attach` gehört. Bei einem unbekannten Unterbefehl zeigt
 * claude die allgemeine Hilfe und endet trotzdem mit 0.
 */
export function isAttachHelp(output: string): boolean {
  return /^Usage: claude attach\b/m.test(output)
}

/** Argumente für `claude --bg`. Ohne Wahl fehlt der Schalter. */
export function newSessionArguments(input: StartInput): string[] {
  // Ein Nullzeichen passt in keinen Befehl.
  const clean = (text = ''): string => text.replaceAll('\0', '')
  const option = (flag: string, value: string | undefined): string[] => (value ? [`${flag}=${value}`] : [])
  const prompt = clean(input.prompt)
  const args = [
    '--bg',
    ...option('--model', input.model),
    ...option('--effort', input.effort),
    ...option('--permission-mode', input.permissionMode),
    // `-n` in der Langform: Mit „=“ gilt auch ein Name mit „-“ am Anfang als Name.
    ...option('--name', clean(input.name).trim())
  ]
  if (prompt.trim()) {
    // Nach „--“ ist auch ein Text mit „-“ am Anfang kein Schalter. Ein
    // Unterbefehl wäre ein einzelnes Wort wie „update“ trotzdem: `claude -- mcp`
    // ruft `mcp` auf. Mit dem Leerzeichen ist es keiner.
    const text = /\s/.test(prompt) ? prompt : `${prompt} `
    args.push('--', text)
  }
  return args
}

/**
 * Die kurze ID aus der Zeile „backgrounded · <ID> …“. Aus einem Terminal steht
 * davor oft noch der Fenstertitel oder eine Bewegung der Schreibmarke statt
 * eines Zeilenumbruchs; dort gilt sie auch mitten in der Zeile.
 */
export function backgroundedAttachId(output: string, fromTerminal = false): AttachId | undefined {
  const text = stripVTControlCharacters(withoutOsc(output))
  const found = (fromTerminal ? /backgrounded\W+([\w-]+)/ : /^backgrounded\W+([\w-]+)/m).exec(text)?.[1]
  return attachIdFrom(found)
}

/** Die kurze ID der Kopie aus „… started a copy as <ID>“. */
export function announcedCopy(output: string): AttachId | undefined {
  return attachIdFrom(/started a copy as ([\w-]+)/.exec(output)?.[1])
}

/**
 * Ohne Fenstertitel und andere OSC-Folgen samt Inhalt. `stripVTControlCharacters`
 * lässt einen Titel mit „\“ halb stehen, etwa den Pfad unter Windows.
 */
function withoutOsc(output: string): string {
  const [first = '', ...rest] = output.split('\u001b]')
  return (
    first +
    rest
      .map((part) => {
        const ends = [part.indexOf('\u0007'), part.indexOf('\u001b\\')].filter((index) => index >= 0)
        if (!ends.length) return ''
        const end = Math.min(...ends)
        return part.slice(end + (part[end] === '\u0007' ? 1 : 2))
      })
      .join('')
  )
}

/** Warum `claude --bg` gescheitert ist, als Fehlerart aus `shared/failure.ts`. */
export function backgroundFailure(name: string, { exitCode, stdout, stderr }: ShellResult, text: Messages): Failed {
  const output = stripVTControlCharacters([stderr.trim(), stdout.trim()].filter(Boolean).join('\n'))
  if (exitCode !== 0 && /^\s*Workspace not trusted\./m.test(output)) {
    return new Failed('workspace-trust', text.failures.newSession.workspaceTrust)
  }
  if (exitCode !== 0 && /bypassPermissions requires accepting the disclaimer/.test(output)) {
    return new Failed('bypass-disclaimer', text.failures.newSession.bypassDisclaimer)
  }
  return new Failed('cli-failed', `${text.failures.common.commandFailed(name, exitCode)}\n${output}`)
}
