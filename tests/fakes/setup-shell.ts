/**
 * Ersatz für den Port `SetupShell` (worktree-management/06): Antworten statt
 * einer Shell. Jeder Befehl landet in `calls`; ohne Antwort endet er mit 0.
 */
import type { SetupCommand, SetupRun, SetupShell } from '../../src/main/ports/setup-shell'

interface FakeAnswer {
  output?: string
  run?: SetupRun
}

export function fakeSetupShell(
  answers: Record<string, FakeAnswer> = {}
): SetupShell & { calls: { command: string; options: SetupCommand }[] } {
  const calls: { command: string; options: SetupCommand }[] = []
  return {
    calls,
    async run(command, options) {
      calls.push({ command, options })
      if (options.signal?.aborted) return { reason: 'cancelled' }
      const answer = answers[command] ?? {}
      if (answer.output) options.output(answer.output)
      return answer.run ?? { exitCode: 0 }
    }
  }
}
