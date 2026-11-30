/** Prüfung beim Start: Passt das installierte `claude`? Ohne Versionsvergleich. */
import type { ClaudeCheckResult, ClaudeProblem } from '../shared/claude-check'
import type { Platform, ShellResult } from './platform'

type CheckPlatform = Pick<Platform, 'findClaude' | 'runClaude' | 'claudeInstallCommand'>

interface Step {
  command: string
  run(platform: CheckPlatform): Promise<ShellResult>
  passed(result: ShellResult): boolean
  missing: string
  fix: 'install' | 'update'
}

const steps: Step[] = [
  {
    command: 'claude',
    run: (platform) => platform.findClaude(),
    passed: () => true,
    missing: 'Der Befehl „claude“ wurde nicht gefunden.',
    fix: 'install'
  },
  {
    command: 'claude agents --json',
    run: (platform) => platform.runClaude(['agents', '--json']),
    passed: ({ stdout }) => isJsonArray(stdout),
    missing: '„claude agents --json“ liefert keine Liste der Sessions.',
    fix: 'update'
  },
  {
    command: 'claude attach --help',
    run: (platform) => platform.runClaude(['attach', '--help']),
    // Bei einem unbekannten Unterbefehl zeigt claude die allgemeine Hilfe und
    // endet trotzdem mit 0. Darum muss die Hilfe zu „attach“ gehören.
    passed: ({ stdout }) => /^Usage: claude attach\b/m.test(stdout),
    missing: '„claude attach“ wird nicht unterstützt.',
    fix: 'update'
  }
]

function isJsonArray(text: string): boolean {
  try {
    return Array.isArray(JSON.parse(text))
  } catch {
    return false
  }
}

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
        return problem(step.missing, result.stderr || result.stdout)
      }
    } catch (error) {
      return problem(
        `Minimap konnte „${step.command}“ nicht ausführen.`,
        error instanceof Error ? error.message : String(error)
      )
    }
  }
  return { ok: true }
}
