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
import { AUTOPILOT_PATH, DEFAULT_AUTOPILOT_PROFILE } from '../../../shared/autopilot/autopilot-profile'
import { backgroundStartCall } from '../../../shared/cli-calls/claude-runs'
import { backgroundReply } from '../../../shared/prompts/encode/terminal'
import type { PerCall, CallValues } from '../../../shared/cli-calls/types'
import { Failed, failureOf, ProcessTimedOut } from '../../../shared/failure'
import { refusalFailure } from '../../../shared/cli-calls/refusal'
import type { SessionResult } from '../../ports/agent-provider'
import type { AgentRunOptions, CliCalls } from '../../ports/agent-cli'
import type { PlatformId } from '../../ports/host-platform'
import { messages } from '../../../shared/i18n/current'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import type { AttachId, Backgrounded, ClaudeCli, ListedAgent, ShellResult, StartInput } from '../../ports/claude-cli'

export type { AttachId } from '../../ports/claude-cli'

/** Wie `attachIdFrom`, aber eine unpassende ID ist ein Fehler. */
export function checkedAttachId(value: string): AttachId {
  const attachId = attachIdFrom(value)
  if (!attachId) throw new Failed('invalid-input', messages().failures.common.unexpectedId(value))
  return attachId
}

type Calls = Pick<CliCalls, 'run' | 'profile'> & Partial<Pick<CliCalls, 'checkStart' | 'prepare'>>
/** Den Startprompt weist nur Überlänge ab (Schutzsatz, cli-aufrufe/20); dann startet nichts. */
const promptRefused = (): SessionResult<Backgrounded> => ({ ok: false, failure: refusalFailure('too-large') })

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

/** Womit eine Shell endet, wenn sie `claude` nicht starten konnte: keine Rechte (126) oder nicht gefunden (127). */
const SHELL_NOT_STARTED: readonly (number | null)[] = [126, 127]

/**
 * `claude agents` mit einer Art für jedes Scheitern (agenten-zugriff/68): nicht gestartet, ohne Antwort oder nicht
 * lesbar. Die Meldung nennt nie die Ausgabe: Sie kann Pfade, Namen oder Zugangsdaten enthalten und landet im Protokoll (A15).
 */
async function agentList(calls: Calls, values: CallValues, throughShell: boolean) {
  const text = messages().failures.common
  let result: ShellResult
  try {
    result = await session(calls, values, { timing: 'agents' })
  } catch (error) {
    throw error instanceof ProcessTimedOut ? new Failed('timed-out', error.message) : error
  }
  if (result.exitCode !== 0) {
    const kind = throughShell && SHELL_NOT_STARTED.includes(result.exitCode) ? 'not-started' : 'answer-unreadable'
    throw new Failed(kind, text.commandFailed(commandNames.list, result.exitCode))
  }
  try {
    return readAgents(result.stdout, messages())
  } catch {
    throw new Failed('answer-unreadable', text.agentsNoList)
  }
}

/** `platform`: Unter macOS und Linux kann `claude` über die Login-Shell starten; ihre Exitcodes 126 und 127 gelten dort. */
export function claudeCli(calls: Calls, platform?: PlatformId): ClaudeCli {
  const present = 'present'
  async function listAgents({
    includeStopped = false,
    onUnreadable
  }: Parameters<ClaudeCli['listAgents']>[0] = {}): Promise<ListedAgent[]> {
    const values: CallValues = { agents: present, json: present, ...(includeStopped && { all: present }) }
    const { agents, unreadable } = await agentList(calls, values, platform !== undefined && platform !== 'win32')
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
    ...(calls.checkStart && { checkStart: calls.checkStart }),
    startInBackground(input, cwd, env) {
      if (input.unattended) return startUnattended(calls, input, cwd, env)
      const call = backgroundStartCall(input)
      if ('reason' in call) return Promise.resolve(promptRefused())
      return runInBackground(calls, call, cwd, commandNames.start, env)
    },
    async resumeInBackground(sessionId, cwd, env, prompt) {
      const started =
        prompt === undefined
          ? await runInBackground(calls, resumeCall(sessionId, ''), cwd, commandNames.resume, env)
          : await resumeUnattended(calls, sessionId, prompt, cwd, env)
      if (!started.ok) return started
      const { value } = started
      return { ok: true, value: { ...value, copy: announcedCopy(value.output) === value.attachId } }
    },
    stop: async (attachId, beforeRun) =>
      session(
        calls,
        { stop: { value: [checkedAttachId(attachId)] } },
        { timing: 'stop', ...(beforeRun && { beforeRun }) }
      ),
    // `rm` ohne Zwang: Es verwirft nichts, was nicht gesichert ist.
    remove: async (attachId) => session(calls, { remove: { value: [checkedAttachId(attachId)] } })
  }
}

/**
 * Der Start ohne Klick (Q45): über `claude.autopilot` mit seinem Profil (ab Werk `workspace`, also `auto`). Welchen
 * Modus er nie nimmt, sagt die Regel des Wegs (`CallPath.unattended`); von hier kommt nur, ob Claude `auto` ausblendet.
 */
function startUnattended(
  calls: Calls,
  input: StartInput,
  cwd: string,
  env: Readonly<Record<string, string>> | undefined
): Promise<SessionResult<Backgrounded>> {
  const call = backgroundStartCall({ ...input, profile: input.profile ?? DEFAULT_AUTOPILOT_PROFILE })
  if ('reason' in call) return Promise.resolve(promptRefused())
  const request = { ...call, hiddenModes: input.unattended?.autoHidden ? ['auto'] : [] }
  return runInBackground(calls, request, cwd, commandNames.start, env, AUTOPILOT_PATH)
}

const resumeCall = (sessionId: string, prompt: string): PerCall => ({
  values: { resume: { value: sessionId } },
  input: { kind: 'argument', value: prompt }
})

/**
 * Weckt eine Session ohne Nutzer mit einem Auftrag (workflows/84). Sie nimmt ihre gespeicherten Rechte mit; jedes
 * weitere Argument startete stattdessen eine Kopie mit anderen. Darum muss der vorbereitete Aufruf genau dieser sein.
 */
async function resumeUnattended(
  calls: Calls,
  sessionId: string,
  prompt: string,
  cwd: string,
  env: Readonly<Record<string, string>> | undefined
): Promise<SessionResult<Backgrounded>> {
  const reply = backgroundReply(prompt)
  if ('reason' in reply) return promptRefused()
  const request = resumeCall(sessionId, reply.value)
  const plan = await calls.prepare?.('claude.background', { ...request, ...(env && { worktree: env }) }, cwd)
  if (!plan) return { ok: false, failure: refusalFailure('path-unsupported') }
  if ('reason' in plan) return { ok: false, failure: refusalFailure(plan.reason) }
  const exact = ['--bg', '--resume', sessionId, '--', reply.value]
  if (plan.args.length !== exact.length || plan.args.some((arg, index) => arg !== exact[index]))
    return { ok: false, failure: refusalFailure('flag-locked') }
  return runInBackground(calls, request, cwd, commandNames.resume, env, 'claude.background', true)
}

/** Führt ein `claude --bg …` aus und liest die kurze ID der Session. `name` nennt den Befehl in der Fehlermeldung. */
async function runInBackground(
  calls: Calls,
  request: PerCall,
  cwd: string,
  name: string,
  worktree?: Readonly<Record<string, string>>,
  path = 'claude.background',
  unattended = path === AUTOPILOT_PATH
): Promise<SessionResult<Backgrounded>> {
  let result
  try {
    // Das Konto in genau dieser Umgebung (mehrere-konten/04, D14); ohne Nutzer muss es angemeldet sein.
    const failure = await calls.checkStart?.({ path, cwd, unattended })
    if (failure) return { ok: false, failure }
    const ran = await calls.run(path, { ...request, ...(worktree && { worktree }) }, { cwd, timing: 'bg' })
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
