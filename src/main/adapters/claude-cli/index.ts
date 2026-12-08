/**
 * Adapter „Claude-CLI“: die einzige Stelle, die Argumente von `claude` kennt
 * und seine Ausgabe liest. Aufgezeichnete Ausgaben einer echten CLI liegen
 * unter `samples/<Version>/`.
 */
import { stripVTControlCharacters } from 'node:util'
import { Failed } from '../../../shared/failure'
import { messages } from '../../../shared/i18n/current'
import type {
  AttachId,
  Backgrounded,
  ClaudeCli,
  ClaudeProcess,
  ListedAgent,
  SessionId,
  ShellResult,
  StartInput,
  TerminalCommand
} from '../../ports/claude-cli'

export type { AttachId, Backgrounded, ClaudeCli, ListedAgent, SessionId, StartInput } from '../../ports/claude-cli'

/**
 * Eine kurze ID enthält weder Leerzeichen noch sonstige Sonderzeichen und
 * beginnt nicht mit „-“: Sonst wäre sie ein Schalter.
 */
export function attachIdFrom(value: unknown): AttachId | undefined {
  return typeof value === 'string' && /^\w[\w-]*$/.test(value) ? (value as AttachId) : undefined
}

/** Wie `attachIdFrom`, aber eine unpassende ID ist ein Fehler. */
export function checkedAttachId(value: string): AttachId {
  const attachId = attachIdFrom(value)
  if (!attachId) throw new Failed('invalid-input', messages().failures.common.unexpectedId(value))
  return attachId
}

/** So nennen Meldungen die Befehle. */
export const commandNames = {
  list: 'claude agents --json',
  attachHelp: 'claude attach --help',
  start: 'claude --bg',
  resume: 'claude --bg --resume',
  stop: 'claude stop'
} as const

export function claudeCli(platform: Pick<ClaudeProcess, 'runClaude'>): ClaudeCli {
  async function listAgents({ includeStopped = false } = {}): Promise<ListedAgent[]> {
    const args = includeStopped ? ['agents', '--json', '--all'] : ['agents', '--json']
    const result = await platform.runClaude(args, { timing: 'agents' })
    if (result.exitCode !== 0) {
      // Ohne die Ausgabe: Sie kann Pfade, Namen oder Zugangsdaten enthalten und landet im Protokoll (A15).
      throw new Error(messages().failures.common.commandFailed(commandNames.list, result.exitCode))
    }
    return parseAgents(result.stdout)
  }

  return {
    probeList: () => platform.runClaude(['agents', '--json'], { timing: 'agents' }),
    probeAttach: () => platform.runClaude(['attach', '--help']),
    listAgents,
    startInBackground: (input, cwd) =>
      runInBackground(platform, newSessionArguments(input), cwd, commandNames.start),
    async resumeInBackground(sessionId, cwd) {
      const started = await runInBackground(platform, ['--bg', '--resume', sessionId], cwd, commandNames.resume)
      return { ...started, copy: announcedCopy(started.output) === started.attachId }
    },
    stop: async (attachId) => platform.runClaude(['stop', checkedAttachId(attachId)], { timing: 'stop' }),
    // `rm` ohne Zwang: Es verwirft nichts, was nicht gesichert ist.
    remove: async (attachId) => platform.runClaude(['rm', checkedAttachId(attachId)])
  }
}

/** Wie eine PTY `claude attach` startet. Das Wie kommt von der Plattform, die Argumente von hier. */
export function attachCommand(platform: Pick<ClaudeProcess, 'claudeTerminal'>, attachId: AttachId): TerminalCommand {
  return platform.claudeTerminal(['attach', checkedAttachId(attachId)])
}

// --- Lesen der Ausgabe ------------------------------------------------------

/** `claude agents --json`: eine Liste. Einträge ohne volle ID fallen weg. */
export function parseAgents(output: string): ListedAgent[] {
  const data: unknown = JSON.parse(output)
  if (!Array.isArray(data)) throw new Error(messages().failures.common.agentsNoList)
  return data.flatMap((entry: unknown): ListedAgent[] => {
    if (typeof entry !== 'object' || entry === null) return []
    const { sessionId, id, cwd, name, startedAt, pid, kind, status, state, waitingFor } = entry as Record<string, unknown>
    if (typeof sessionId !== 'string') return []
    return [{ sessionId: sessionId as SessionId, attachId: attachIdFrom(id), cwd, name, startedAt, pid, kind, status, state, waitingFor }]
  })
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
/**
 * Interaktiv gestartet zeigt Claude Code damit den Hinweis zu `bypassPermissions`,
 * den `--bg` nur verlangt, aber nie selbst zeigt (Claude Code 2.1.337).
 */
export const bypassDisclaimerArguments: readonly string[] = ['--dangerously-skip-permissions']

export function newSessionArguments(input: StartInput): string[] {
  // Ein Nullzeichen passt in keinen Befehl.
  const clean = (text = ''): string => text.replaceAll('\0', '')
  const option = (flag: string, value: string | undefined): string[] =>
    value ? [`${flag}=${value}`] : []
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
  return first + rest.map((part) => {
    const ends = [part.indexOf('\u0007'), part.indexOf('\u001b\\')].filter((index) => index >= 0)
    if (!ends.length) return ''
    const end = Math.min(...ends)
    return part.slice(end + (part[end] === '\u0007' ? 1 : 2))
  }).join('')
}

/** Warum `claude --bg` gescheitert ist, als Fehlerart aus `shared/failure.ts`. */
export function backgroundFailure(name: string, { exitCode, stdout, stderr }: ShellResult): Failed {
  const output = stripVTControlCharacters([stderr.trim(), stdout.trim()].filter(Boolean).join('\n'))
  if (exitCode !== 0 && /^\s*Workspace not trusted\./m.test(output)) {
    return new Failed('workspace-trust', messages().failures.newSession.workspaceTrust)
  }
  if (exitCode !== 0 && /bypassPermissions requires accepting the disclaimer/.test(output)) {
    return new Failed(
      'bypass-disclaimer',
      messages().failures.newSession.bypassDisclaimer
    )
  }
  return new Failed('cli-failed', `${messages().failures.common.commandFailed(name, exitCode)}\n${output}`)
}

/** Führt ein `claude --bg …` aus und liest die kurze ID der Session. `name` nennt den Befehl in der Fehlermeldung. */
async function runInBackground(
  platform: Pick<ClaudeProcess, 'runClaude'>,
  args: readonly string[],
  cwd: string,
  name: string
): Promise<Backgrounded> {
  const result = await platform.runClaude(args, { cwd, timing: 'bg' })
  const output = stripVTControlCharacters([result.stderr.trim(), result.stdout.trim()].filter(Boolean).join('\n'))
  const attachId = result.exitCode === 0 ? backgroundedAttachId(result.stdout) : undefined
  if (!attachId) throw backgroundFailure(name, result)
  return { attachId, output }
}
