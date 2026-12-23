/** Prüfung beim Start: Passt das installierte `claude`? Ohne Versionsvergleich. */
import type { ClaudeCheckResult, ClaudeProblem } from '../../shared/claude-check'
import { commandNames, isAgentList, isAttachHelp } from '../../shared/claude/claude-cli'
import type { ClaudeCli, ShellResult } from '../ports/claude-cli'
import type { FoundProgram } from '../ports/agent-cli'
import type { Logger } from '../ports/logger'
import type { HostPlatform } from '../ports/host-platform'
import type { Messages } from '../../shared/i18n'
import { messages } from '../../shared/i18n/current'

/** Wo Claude liegt, aus der einen Programmsuche (`ProgramLookup.locate('claude')`, cli-aufrufe/07). */
type CheckPlatform = Pick<HostPlatform, 'claudeInstallCommand'> & {
  locate(): Promise<FoundProgram | { reason: 'program-missing' | 'program-incompatible' }>
}

/** Ein gefundenes Programm besteht; ein Grund steht in den Einzelheiten. */
async function located(platform: CheckPlatform): Promise<ShellResult> {
  const found = await platform.locate()
  if ('reason' in found) return { stdout: '', stderr: found.reason, exitCode: 1 }
  return { stdout: found.shell ? `claude: ${found.shell}` : found.file, stderr: '', exitCode: 0 }
}
type CheckCli = Pick<ClaudeCli, 'probeList' | 'probeAttach' | 'version'>

interface Step {
  command: string
  run(platform: CheckPlatform, cli: CheckCli): Promise<ShellResult>
  passed(result: ShellResult): boolean
  /** In der Sprache der App, darum erst beim Prüfen. */
  missing(text: Messages['failures']['claudeCheck']): string
  fix: 'install' | 'update'
}

const steps: Step[] = [
  {
    command: 'claude',
    run: located,
    passed: () => true,
    missing: (text) => text.notFound,
    fix: 'install'
  },
  {
    command: commandNames.list,
    run: (_platform, cli) => cli.probeList(),
    passed: ({ stdout }) => isAgentList(stdout),
    missing: (text) => text.noList(commandNames.list),
    fix: 'update'
  },
  {
    command: commandNames.attachHelp,
    run: (_platform, cli) => cli.probeAttach(),
    passed: ({ stdout }) => isAttachHelp(stdout),
    missing: (text) => text.noAttach,
    fix: 'update'
  }
]

/** Führt die Schritte nacheinander aus und hört beim ersten Fehler auf. */
export async function checkClaude(
  platform: CheckPlatform,
  cli: CheckCli,
  log?: Pick<Logger, 'info'>
): Promise<ClaudeCheckResult> {
  const fixes: Record<Step['fix'], ClaudeProblem['fix']> = {
    install: { kind: 'install', command: platform.claudeInstallCommand },
    update: { kind: 'update', command: 'claude update' }
  }
  for (const step of steps) {
    const problem = (missing: string, details: string): ClaudeCheckResult => ({
      ok: false,
      missing,
      fix: fixes[step.fix],
      details: details.trim()
    })
    try {
      const result = await step.run(platform, cli)
      if (result.exitCode !== 0 || !step.passed(result)) {
        return problem(step.missing(messages().failures.claudeCheck), result.stderr || result.stdout)
      }
    } catch (error) {
      return problem(
        messages().failures.claudeCheck.couldNotRun(step.command),
        error instanceof Error ? error.message : String(error)
      )
    }
  }
  if (log) await logVersion(cli, log)
  return { ok: true }
}

/** Die Version steht einmal je Start im Protokoll: Ein Erfolg gilt bis zum Ende der App. */
async function logVersion(cli: Pick<ClaudeCli, 'version'>, log: Pick<Logger, 'info'>): Promise<void> {
  const version = await cli.version().catch(() => undefined)
  log.info('Claude Code', { version: version ?? 'unbekannt' })
}
