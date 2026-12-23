/**
 * Der echte Startdienst der CLI-Aufrufe (cli-aufrufe/02, 03) über einem Ersatz von `ClaudeProcess`: Tests der Anbieter
 * sehen die Argumente, die der Zusammenbau starten würde, am Ersatz von `printClaude`, `runClaude` und `claudeTerminal`.
 */
import { claudeAgentCli } from '@src/main/adapters/platform/agent-cli'
import { createCliCalls } from '@src/main/cli-calls'
import type { AgentCli, CliCalls } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { StoredOverrides } from '@src/shared/cli-calls/types'
import type { TerminalCall } from '@src/shared/claude/claude-cli'
import { composeCall } from '@src/shared/cli-calls/compose'

/** Mit `stored` die gespeicherten Abweichungen je Weg (cli-aufrufe/08). */
export const cliCallsOn = (process: Partial<ClaudeProcess>, stored?: StoredOverrides): CliCalls =>
  createCliCalls(claudeAgentCli(process), stored)

export const cliCallsOver = (printClaude: NonNullable<ClaudeProcess['printClaude']>): CliCalls =>
  cliCallsOn({ printClaude })

/** Ein Port, der nur über Pipes startet; `run` und `terminal` gibt es hier nicht. */
export const pipeOnly = (spawn: AgentCli['spawn']): AgentCli => ({ spawn })

/** Der echte Startdienst über einem beliebigen Port, für Anbieter, die ihn selbst bauen (`launch`, cli-aufrufe/05). */
export const launchCliCalls: (cli: AgentCli) => CliCalls = createCliCalls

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
