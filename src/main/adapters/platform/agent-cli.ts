/**
 * Der Port `AgentCli` über `ClaudeProcess` (cli-aufrufe/02, 03): Die Plattform sucht `claude` und startet es. Über
 * Pipes (`printClaude`) filtert sie die Umgebung mit der Allowlist; Zusatz- und Protokollvariablen des Aufrufs kommen
 * nach dem Filter dazu, was `withAgentEnvironment` und `withPrintSessionTokens` je Start setzen, legt sich zuletzt
 * darüber. Einmal ausgeführt (`runClaude`) und in der PTY (`claudeTerminal`) erbt `claude` die Umgebung der Plattform;
 * die Variablen des Aufrufs kommen dazu. Ohne Variablen bleibt der Aufruf an der Plattform, wie er war.
 */
import type { AgentCli, PreparedCall } from '../../ports/agent-cli'
import type { ClaudeProcess } from '../../ports/claude-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { layeredVariables } from '../../../shared/cli-calls/environment'

/** Variablen und gewähltes Programm des Aufrufs (cli-aufrufe/48, 52), nur wo es welche gibt. */
const own = ({ environment, program }: PreparedCall) => ({
  ...(Object.keys(environment).length && { env: environment }),
  ...(program !== undefined && { program })
})

/** `run` und `terminal` nur, wenn die Plattform sie kann; sonst nennt der Startdienst `path-unsupported`. */
export function claudeAgentCli(process: Partial<ClaudeProcess> & Partial<Pick<HostPlatform, 'id'>>): AgentCli {
  const { runClaude, claudeTerminal } = process
  return {
    pipes: !!process.printClaude,
    async spawn(plan, options, stdout) {
      if (!process.printClaude) return { reason: 'not-installed' }
      return process.printClaude(plan.args, { ...options, ...own(plan), stdin: plan.stdin }, stdout)
    },
    ...(runClaude && {
      async run(plan, options) {
        const given = { ...options, ...own(plan) }
        return Object.keys(given).length ? runClaude(plan.args, given) : runClaude(plan.args)
      }
    }),
    ...(claudeTerminal && {
      terminal({ args, environment, program }) {
        if (!Object.keys(environment).length)
          return program === undefined ? claudeTerminal(args) : claudeTerminal(args, program)
        const command = claudeTerminal(args, program, environment)
        return { ...command, env: layeredVariables(process.id === 'win32', command.env ?? {}, environment) }
      }
    })
  } satisfies AgentCli
}
