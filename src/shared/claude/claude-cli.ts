/**
 * Die reinen Teile des Adapters „Claude-CLI“: das Lesen der Ausgabe von `claude`, ohne Prozess und ohne Node, und die
 * Argumente für die PTY aus dem Aufrufkatalog (`claude.terminal`, cli-aufrufe/03). Aufgezeichnete Ausgaben einer echten
 * CLI liegen unter `fixtures/claude-cli/<Version>/` im Wurzelordner. Was `claude` startet, steht in
 * `src/main/adapters/claude-cli/`.
 */
import { sessionIdFrom } from '../brands'
import type { Failure } from '../failure'
import type { Messages } from '../i18n'
import type { AttachId, ListedAgent, ShellResult, StartInput } from '../sessions/provider-io'
import { backgroundStartCall } from '../cli-calls/claude-runs'
import { composeCall } from '../cli-calls/compose'
import { START_PATHS, startMode } from '../cli-calls/start-profiles'
import type { PathOverrides, PerCall } from '../cli-calls/types'
import type { Refused } from '../file-problem'
import type { PromptReason } from '../prompts/reasons'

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
 * Die Argumente für `claude --bg` (`claude.background`), wie der Startdienst sie zusammensetzt; leer, wenn sich der
 * Aufruf nicht zusammensetzen lässt. Ohne Wahl fehlt der Schalter (`backgroundStartCall`).
 */
export function newSessionArguments(input: StartInput): string[] {
  const call = backgroundStartCall(input)
  const plan = 'reason' in call ? call : composeCall('claude.background', {}, call)
  return 'reason' in plan ? [] : [...plan.args]
}

/** Ein Aufruf des Wegs `claude.terminal`: Werte, Profil, Eingabe und Kontext des Starts, die der Startdienst zusammensetzt. */
export type TerminalCall = Pick<PerCall, 'values' | 'input' | 'template' | 'profile'>

/**
 * Ein Start in der PTY (`claude.terminal`): `claude --bg` mit den Werten des Dialogs, oder `bypass-disclaimer`:
 * interaktiv gestartet zeigt Claude Code damit den Hinweis zu `bypassPermissions`, den `--bg` nur verlangt, aber nie
 * selbst zeigt (Claude Code 2.1.337). Einen Prompt über der Grenze weist der Schutzsatz ab (`too-large`).
 */
export function terminalCall(start: 'bypass-disclaimer'): TerminalCall
export function terminalCall(start: StartInput): TerminalCall | Refused<PromptReason>
export function terminalCall(start: StartInput | 'bypass-disclaimer'): TerminalCall | Refused<PromptReason> {
  if (start === 'bypass-disclaimer')
    return { values: { 'dangerously-skip-permissions': 'present' }, input: { kind: 'argument', value: '' } }
  const call = backgroundStartCall(start)
  if ('reason' in call) return call
  return { ...call, values: { background: 'present', ...call.values } }
}

/**
 * Ob ein Start im Terminal den Hinweis zu `bypassPermissions` verlangt: nach dem Modus, den das Profil mit den
 * gespeicherten Abweichungen von `claude.terminal` setzt, nicht nach der Kennung des Profils (cli-aufrufe/31).
 */
export function needsBypassDisclaimer(
  profile: StartInput['profile'],
  overrides: { of(path: string): PathOverrides } | undefined
): boolean {
  return startMode('claude', profile, overrides?.of(START_PATHS.claude) ?? {}) === 'bypassPermissions'
}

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
