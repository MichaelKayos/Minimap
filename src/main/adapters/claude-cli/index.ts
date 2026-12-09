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
  newSessionArguments,
  parseAgents
} from '../../../shared/claude/claude-cli'
import { Failed } from '../../../shared/failure'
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
    return parseAgents(result.stdout, messages())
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

/**
 * Interaktiv gestartet zeigt Claude Code damit den Hinweis zu `bypassPermissions`,
 * den `--bg` nur verlangt, aber nie selbst zeigt (Claude Code 2.1.337).
 */
export const bypassDisclaimerArguments: readonly string[] = ['--dangerously-skip-permissions']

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
  if (!attachId) throw backgroundFailure(name, result, messages())
  return { attachId, output }
}
