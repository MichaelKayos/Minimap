/** Prüfung beim Start: Passt das installierte `claude`? Ohne Versionsvergleich. */
import type { ClaudeCheckResult, ClaudeProblem } from '../shared/claude-check'
import { claudeCli, commandNames, isAgentList, isAttachHelp } from './adapters/claude-cli'
import type { Platform, ShellResult } from './adapters/platform'
import type { Messages } from '../shared/i18n'
import { messages } from './messages'

type CheckPlatform = Pick<Platform, 'findClaude' | 'runClaude' | 'claudeInstallCommand'>

interface Step {
  command: string
  run(platform: CheckPlatform): Promise<ShellResult>
  passed(result: ShellResult): boolean
  /** In der Sprache der App, darum erst beim Prüfen. */
  missing(text: Messages['failures']['claudeCheck']): string
  fix: 'install' | 'update'
}

const steps: Step[] = [
  {
    command: 'claude',
    run: (platform) => platform.findClaude(),
    passed: () => true,
    missing: (text) => text.notFound,
    fix: 'install'
  },
  {
    command: commandNames.list,
    run: (platform) => claudeCli(platform).probeList(),
    passed: ({ stdout }) => isAgentList(stdout),
    missing: (text) => text.noList(commandNames.list),
    fix: 'update'
  },
  {
    command: commandNames.attachHelp,
    run: (platform) => claudeCli(platform).probeAttach(),
    passed: ({ stdout }) => isAttachHelp(stdout),
    missing: (text) => text.noAttach,
    fix: 'update'
  }
]

/** Führt die Schritte nacheinander aus und hört beim ersten Fehler auf. */
export async function checkClaude(platform: CheckPlatform): Promise<ClaudeCheckResult> {
  const fixes: Record<Step['fix'], ClaudeProblem['fix']> = {
    install: { action: 'Installieren', command: platform.claudeInstallCommand },
    update: { action: 'Aktualisieren', command: 'claude update' }
  }
  for (const step of steps) {
    const problem = (missing: string, details: string): ClaudeCheckResult => ({
      ok: false,
      missing,
      fix: fixes[step.fix],
      details: details.trim()
    })
    try {
      const result = await step.run(platform)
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
  return { ok: true }
}
