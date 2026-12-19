/**
 * Die reinen Teile des Adapters „Claude-CLI“: Argumente für `claude` und das
 * Lesen seiner Ausgabe, ohne Prozess und ohne Node. Aufgezeichnete Ausgaben
 * einer echten CLI liegen unter `fixtures/claude-cli/<Version>/` im Wurzelordner. Was `claude`
 * startet, steht in `src/main/adapters/claude-cli/`.
 */
import { sessionIdFrom } from '../brands'
import type { Failure } from '../failure'
import type { Messages } from '../i18n'
import type { AttachId, ListedAgent, ShellResult, StartInput } from '../sessions/provider-io'
import { extensionToolsStartArguments } from '../extension-tools/tools'
import { studioStartArguments } from '../studio/studio-tool'

export type { AttachId, ListedAgent, ShellResult, StartInput } from '../sessions/provider-io'
import { stripVTControlCharacters } from '../terminal/vt-control'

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

/** `claude agents --json`: eine Liste. Einträge ohne volle ID fallen weg; ihre Zahl steht dabei (für das Protokoll, ohne Inhalt). */
export function readAgents(output: string, text: Messages): { agents: ListedAgent[]; unreadable: number } {
  const data: unknown = JSON.parse(output)
  if (!Array.isArray(data)) throw new Error(text.failures.common.agentsNoList)
  const agents = data.flatMap((entry: unknown): ListedAgent[] => {
    if (typeof entry !== 'object' || entry === null) return []
    const { sessionId, id, cwd, name, startedAt, pid, kind, status, state, waitingFor } = entry as Record<
      string,
      unknown
    >
    const fullId = sessionIdFrom(sessionId)
    if (fullId === undefined) return []
    return [
      {
        sessionId: fullId,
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

/**
 * Argumente für `claude --bg`. Ohne Wahl fehlt der Schalter. Mit `mcpConfig` nur der Server „studio“, mit
 * `extensionToolsConfig` nur der Server „extensions“ (erweiterungen/17); ohne beide kein MCP-Schalter.
 */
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
    ...option('--name', clean(input.name).trim()),
    // Nur beim ersten Start einer Session aus dem Studio; Fortsetzen geht ohne (Spike 06 §2.3).
    ...(input.mcpConfig ? studioStartArguments(input.mcpConfig) : []),
    ...(input.extensionToolsConfig && !input.mcpConfig ? extensionToolsStartArguments(input.extensionToolsConfig) : []),
    // Arbeitsstand-Zugang (Ticket 69): nur dazu, ohne `--strict-mcp-config`; die Server des Nutzers bleiben.
    ...option('--mcp-config', input.workContextConfig)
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

/** Ein erfolgreicher Exit ohne Kennung ist keine Ablehnung. */
export function backgroundFailure(name: string, { exitCode, stdout, stderr }: ShellResult, text: Messages): Failure {
  if (exitCode === 0) return { kind: 'unclear-start', message: text.failures.newSession.unclear }
  const output = stripVTControlCharacters([stderr.trim(), stdout.trim()].filter(Boolean).join('\n'))
  if (/^\s*Workspace not trusted\./m.test(output)) {
    return { kind: 'workspace-trust', message: text.failures.newSession.workspaceTrust }
  }
  if (/bypassPermissions requires accepting the disclaimer/.test(output)) {
    return { kind: 'bypass-disclaimer', message: text.failures.newSession.bypassDisclaimer }
  }
  return { kind: 'cli-failed', message: `${text.failures.common.commandFailed(name, exitCode)}\n${output}` }
}
