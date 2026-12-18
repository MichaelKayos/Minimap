/**
 * Adapter „Claude-CLI“: ruft `claude` über die Plattform auf. Die Argumente und
 * das Lesen der Ausgabe stehen rein in `src/shared/claude/claude-cli.ts`, die
 * aufgezeichneten Ausgaben einer echten CLI unter `fixtures/claude-cli/` im Wurzelordner.
 */
import {
  announcedCopy,
  attachIdFrom,
  backgroundedAttachId,
  backgroundFailure,
  commandNames,
  newSessionArguments,
  readAgents,
  versionOf
} from '../../../shared/claude/claude-cli'
import { Failed, failureOf } from '../../../shared/failure'
import type { SessionResult } from '../../ports/agent-provider'
import { messages } from '../../../shared/i18n/current'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import type {
  AttachId,
  Backgrounded,
  ClaudeCli,
  ClaudeProcess,
  ListedAgent,
  TerminalCommand
} from '../../ports/claude-cli'

export type { AttachId } from '../../ports/claude-cli'

/** Wie `attachIdFrom`, aber eine unpassende ID ist ein Fehler. */
export function checkedAttachId(value: string): AttachId {
  const attachId = attachIdFrom(value)
  if (!attachId) throw new Failed('invalid-input', messages().failures.common.unexpectedId(value))
  return attachId
}

export function claudeCli(platform: Pick<ClaudeProcess, 'runClaude'>): ClaudeCli {
  async function listAgents({
    includeStopped = false,
    onUnreadable
  }: Parameters<ClaudeCli['listAgents']>[0] = {}): Promise<ListedAgent[]> {
    const args = includeStopped ? ['agents', '--json', '--all'] : ['agents', '--json']
    const result = await platform.runClaude(args, { timing: 'agents' })
    if (result.exitCode !== 0) {
      // Ohne die Ausgabe: Sie kann Pfade, Namen oder Zugangsdaten enthalten und landet im Protokoll (A15).
      throw new Error(messages().failures.common.commandFailed(commandNames.list, result.exitCode))
    }
    const { agents, unreadable } = readAgents(result.stdout, messages())
    if (unreadable > 0) onUnreadable?.(unreadable)
    return agents
  }

  return {
    probeList: () => platform.runClaude(['agents', '--json'], { timing: 'agents' }),
    probeAttach: () => platform.runClaude(['attach', '--help']),
    async version() {
      const result = await platform.runClaude(['--version'])
      return result.exitCode === 0 ? versionOf(result.stdout) : undefined
    },
    listAgents,
    startInBackground: (input, cwd, env) =>
      runInBackground(platform, newSessionArguments(input), cwd, commandNames.start, env),
    async resumeInBackground(sessionId, cwd, env) {
      const started = await runInBackground(platform, ['--bg', '--resume', sessionId], cwd, commandNames.resume, env)
      if (!started.ok) return started
      const { value } = started
      return { ok: true, value: { ...value, copy: announcedCopy(value.output) === value.attachId } }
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

/** Führt ein `claude --bg …` aus und liest die kurze ID der Session. `name` nennt den Befehl in der Fehlermeldung. */
async function runInBackground(
  platform: Pick<ClaudeProcess, 'runClaude'>,
  args: readonly string[],
  cwd: string,
  name: string,
  env?: Readonly<Record<string, string>>
): Promise<SessionResult<Backgrounded>> {
  let result
  try {
    result = await platform.runClaude(args, { cwd, timing: 'bg', ...(env && { env }) })
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
  const output = stripVTControlCharacters([result.stderr.trim(), result.stdout.trim()].filter(Boolean).join('\n'))
  const attachId = result.exitCode === 0 ? backgroundedAttachId(result.stdout) : undefined
  if (!attachId) return { ok: false, failure: backgroundFailure(name, result, messages()) }
  return { ok: true, value: { attachId, output } }
}
