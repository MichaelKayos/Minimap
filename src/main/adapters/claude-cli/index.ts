/**
 * Adapter „Claude-CLI“: ruft `claude` über den Startdienst auf (`claude.sessions`, `claude.background`,
 * `claude.autopilot` für den Start ohne Klick (Q45), `claude.terminal`, cli-aufrufe/03); die Argumente stehen im Aufrufkatalog (`shared/cli-calls/claude-runs.ts`). Das
 * Lesen der Ausgabe steht rein in `src/shared/claude/claude-cli.ts`, die aufgezeichneten Ausgaben einer echten CLI
 * unter `fixtures/claude-cli/` im Wurzelordner.
 */
import {
  announcedCopy,
  attachIdFrom,
  backgroundedAttachId,
  backgroundFailure,
  commandNames,
  readAgents,
  versionOf
} from '../../../shared/claude/claude-cli'
import { AUTOPILOT_PATH, DEFAULT_AUTOPILOT_PROFILE, unattendedMode } from '../../../shared/autopilot/autopilot-profile'
import { backgroundStartCall } from '../../../shared/cli-calls/claude-runs'
import type { CallRequest, CallValues } from '../../../shared/cli-calls/types'
import { Failed, failureOf } from '../../../shared/failure'
import { refusalFailure } from '../../../shared/cli-calls/refusal'
import type { SessionResult } from '../../ports/agent-provider'
import type { AgentRunOptions, CliCalls } from '../../ports/agent-cli'
import { messages } from '../../../shared/i18n/current'
import { environmentContext } from '../../../shared/template-variables/environment'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import type {
  AttachId,
  Backgrounded,
  ClaudeCli,
  ListedAgent,
  ShellResult,
  StartInput,
  TerminalCommand
} from '../../ports/claude-cli'

export type { AttachId } from '../../ports/claude-cli'

/** Wie `attachIdFrom`, aber eine unpassende ID ist ein Fehler. */
export function checkedAttachId(value: string): AttachId {
  const attachId = attachIdFrom(value)
  if (!attachId) throw new Failed('invalid-input', messages().failures.common.unexpectedId(value))
  return attachId
}

type Calls = Pick<CliCalls, 'run' | 'terminal' | 'profile'>
/** Den Startprompt weist nur Überlänge ab (Schutzsatz, cli-aufrufe/20); dann startet nichts. */
const promptRefused = (): SessionResult<Backgrounded> => ({
  ok: false,
  failure: { kind: 'too-large', message: messages().failures.newSession.promptTooLong }
})

/**
 * Ein Befehl der Sessions (`claude.sessions`), einmal mit der Umgebung der Plattform. Lässt er sich nicht
 * zusammensetzen, startet nichts, und der Grund kommt als `Failed` mit seinem Wort (`refusalFailure`).
 */
async function session(calls: Calls, values: CallValues, options?: AgentRunOptions): Promise<ShellResult> {
  const result = await calls.run('claude.sessions', { values }, options)
  if ('reason' in result) throw new Failed(refusalFailure(result.reason))
  return result
}

/** Die Proben der Prüfung beim Start: ein Grund ist ein gescheiterter Schritt mit seinem Wort statt einer Ausgabe. */
async function probe(calls: Calls, values: CallValues, options?: AgentRunOptions): Promise<ShellResult> {
  try {
    return await session(calls, values, options)
  } catch (error) {
    return { stdout: '', stderr: failureOf(error).message, exitCode: 1 }
  }
}

export function claudeCli(calls: Calls): ClaudeCli {
  const present = 'present'
  async function listAgents({
    includeStopped = false,
    onUnreadable
  }: Parameters<ClaudeCli['listAgents']>[0] = {}): Promise<ListedAgent[]> {
    const values: CallValues = { agents: present, json: present, ...(includeStopped && { all: present }) }
    const result = await session(calls, values, { timing: 'agents' })
    if (result.exitCode !== 0) {
      // Ohne die Ausgabe: Sie kann Pfade, Namen oder Zugangsdaten enthalten und landet im Protokoll (A15).
      throw new Error(messages().failures.common.commandFailed(commandNames.list, result.exitCode))
    }
    const { agents, unreadable } = readAgents(result.stdout, messages())
    if (unreadable > 0) onUnreadable?.(unreadable)
    return agents
  }

  return {
    probeList: () => probe(calls, { agents: present, json: present }, { timing: 'agents' }),
    probeAttach: () => probe(calls, { attach: present, help: present }),
    async version() {
      const result = await probe(calls, { version: present })
      return result.exitCode === 0 ? versionOf(result.stdout) : undefined
    },
    listAgents,
    startInBackground(input, cwd, env) {
      if (input.unattended) return startUnattended(calls, input, cwd, env)
      const call = backgroundStartCall(input)
      if ('reason' in call) return Promise.resolve(promptRefused())
      return runInBackground(calls, call, cwd, commandNames.start, env)
    },
    async resumeInBackground(sessionId, cwd, env) {
      const resume = { values: { resume: { value: sessionId } }, input: { kind: 'argument', value: '' } } as const
      const started = await runInBackground(calls, resume, cwd, commandNames.resume, env)
      if (!started.ok) return started
      const { value } = started
      return { ok: true, value: { ...value, copy: announcedCopy(value.output) === value.attachId } }
    },
    stop: async (attachId) => session(calls, { stop: { value: [checkedAttachId(attachId)] } }, { timing: 'stop' }),
    // `rm` ohne Zwang: Es verwirft nichts, was nicht gesichert ist.
    remove: async (attachId) => session(calls, { remove: { value: [checkedAttachId(attachId)] } })
  }
}

/**
 * Wie eine PTY `claude attach` startet (`claude.terminal`). Das Wie kommt von der Plattform. `cwd`: der Ordner der
 * PTY, die Umgebung für Vorlagenvariablen in den Zusätzen (cli-aufrufe/35, Q26); Branch und Basis kennt das Anhängen
 * nicht, ein Argument nur aus ihnen fällt weg.
 */
export function attachCommand(calls: Pick<CliCalls, 'terminal'>, attachId: AttachId, cwd?: string): TerminalCommand {
  const values = { attach: { value: [checkedAttachId(attachId)] } }
  const template = cwd ? { template: { environment: environmentContext(cwd) } } : {}
  const command = calls.terminal('claude.terminal', { values, input: { kind: 'argument', value: '' }, ...template })
  if ('reason' in command) throw new Failed(refusalFailure(command.reason))
  return command
}

/**
 * Der Start ohne Klick (Q45): über `claude.autopilot` mit seinem Profil (ab Werk `workspace`, also `auto`); der Modus
 * des wirksamen Aufrufs nie `bypassPermissions` und ohne `auto`, wenn Claude es ausblendet (`unattendedMode`).
 */
function startUnattended(
  calls: Calls,
  input: StartInput,
  cwd: string,
  env: Readonly<Record<string, string>> | undefined
): Promise<SessionResult<Backgrounded>> {
  const profile = input.profile ?? DEFAULT_AUTOPILOT_PROFILE
  const mode = calls.profile(AUTOPILOT_PATH, { id: profile })?.['permission-mode']
  const effective = typeof mode === 'object' && typeof mode.value === 'string' ? mode.value : undefined
  const call = backgroundStartCall({ ...input, profile }, unattendedMode(effective, !!input.unattended?.autoHidden))
  if ('reason' in call) return Promise.resolve(promptRefused())
  return runInBackground(calls, call, cwd, commandNames.start, env, AUTOPILOT_PATH)
}

/** Führt ein `claude --bg …` aus und liest die kurze ID der Session. `name` nennt den Befehl in der Fehlermeldung. */
async function runInBackground(
  calls: Calls,
  request: CallRequest,
  cwd: string,
  name: string,
  env?: Readonly<Record<string, string>>,
  path = 'claude.background'
): Promise<SessionResult<Backgrounded>> {
  let result
  try {
    const ran = await calls.run(path, { ...request, ...(env && { env }) }, { cwd, timing: 'bg' })
    if ('reason' in ran) return { ok: false, failure: refusalFailure(ran.reason) }
    result = ran
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
  const output = stripVTControlCharacters([result.stderr.trim(), result.stdout.trim()].filter(Boolean).join('\n'))
  const attachId = result.exitCode === 0 ? backgroundedAttachId(result.stdout) : undefined
  if (!attachId) return { ok: false, failure: backgroundFailure(name, result, messages()) }
  return { ok: true, value: { attachId, output } }
}
