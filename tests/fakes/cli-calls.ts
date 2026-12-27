/**
 * Der echte Startdienst der CLI-Aufrufe (cli-aufrufe/02, 03) über einem Ersatz von `ClaudeProcess`: Tests der Anbieter
 * sehen die Argumente, die der Zusammenbau starten würde, am Ersatz von `printClaude`, `runClaude` und `claudeTerminal`.
 */
import { claudeAgentCli } from '@src/main/adapters/platform/agent-cli'
import { createCliCallOverrides, createCliCalls, createCliCallStore } from '@src/main/cli-calls'
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { memoryAppData } from './app-data'
import type { AgentCli, CallPrograms, CliCalls } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { TerminalCommand } from '@src/main/ports/agent-provider'
import type { Refused } from '@src/shared/file-problem'
import type { PerCall, StartRefusal, StoredOverrides } from '@src/shared/cli-calls/types'
import type { TerminalCall } from '@src/shared/claude/claude-cli'
import { composeCall } from '@src/shared/cli-calls/compose'
import { claudePrograms } from './programs'

/** Mit `stored` die gespeicherten Abweichungen je Weg (cli-aufrufe/08). */
export const cliCallsOn = (
  process: Partial<ClaudeProcess>,
  stored?: StoredOverrides,
  programs: CallPrograms = claudePrograms(process, stored)
): CliCalls => createCliCalls(claudeAgentCli(process), stored, undefined, programs)

/** Mit `identity` der Stand des Programms, etwa wenn ein Test es austauscht (cli-aufrufe/49). */
export const cliCallsOver = (
  printClaude: NonNullable<ClaudeProcess['printClaude']>,
  identity?: () => string,
  stored?: StoredOverrides
): CliCalls =>
  cliCallsOn({ printClaude }, stored, claudePrograms({ printClaude }, stored, identity && (async () => identity())))

/** Der Befehl der PTY für einen Aufruf, wie Start und Anhängen ihn bekommen: vorbereitet, dann als Befehl (cli-aufrufe/52). */
export async function terminalCommand(
  calls: Pick<CliCalls, 'prepare' | 'terminal'>,
  call: PerCall,
  cwd?: string
): Promise<TerminalCommand | Refused<StartRefusal>> {
  const prepared = await calls.prepare('claude.terminal', call, cwd)
  return 'reason' in prepared ? prepared : calls.terminal(prepared)
}

/** Ein Port, der nur über Pipes startet; `run` und `terminal` gibt es hier nicht. */
export const pipeOnly = (spawn: AgentCli['spawn']): AgentCli => ({ spawn })

/** Der echte Startdienst über einem beliebigen Port, für Anbieter, die ihn selbst bauen (`launch`, cli-aufrufe/05). */
export const launchCliCalls = (cli: AgentCli, stored?: StoredOverrides): CliCalls => createCliCalls(cli, stored)

/**
 * Ein Start im Terminal, der die Argumente sieht, die der Startdienst aus dem Aufruf des Wegs `claude.terminal`
 * zusammensetzt (cli-aufrufe/03); so prüfen die Tests weiter die Befehlszeile.
 */
export const byArgs =
  <R>(run: (args: readonly string[], cwd: string, stop?: AbortSignal, env?: Readonly<Record<string, string>>) => R) =>
  (call: TerminalCall, cwd: string, stop?: AbortSignal, env?: Readonly<Record<string, string>>): R => {
    const plan = composeCall('claude.terminal', {}, call)
    return run('reason' in plan ? [] : plan.args, cwd, stop, env)
  }

/** Der Dienst der Abweichungen über einem leeren `cli-calls.json` im Speicher. */
export const storedCallOverrides = () =>
  createCliCallOverrides({
    store: createCliCallStore(jsonCallFiles(memoryAppData().appData).cliCalls, { info: () => {}, warn: () => {} })
  })
