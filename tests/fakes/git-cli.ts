/**
 * Ersatz für den Port `GitCli` (ADR 0016, 0017): Antworten statt `git`. Ohne
 * Angabe fehlt `git`, wie auf einem Rechner ohne Git.
 */
import type { GitCli, GitRun } from '../../src/main/ports/git-cli'

interface FakeGitAnswers {
  version?: GitRun
  /** Die Antwort je Aufruf; eine Funktion für wechselnde Stände. */
  status?: GitRun | ((folder: string) => GitRun)
}

const missing: GitRun = { reason: 'missing' }

export const gitOutput = (stdout: string, exitCode = 0): GitRun => ({ stdout, stderr: '', exitCode })

export function fakeGitCli(answers: FakeGitAnswers = {}): GitCli & { statusCalls: string[] } {
  const statusCalls: string[] = []
  return {
    statusCalls,
    version: async () => answers.version ?? missing,
    async status(folder) {
      statusCalls.push(folder)
      const answer = answers.status ?? missing
      return typeof answer === 'function' ? answer(folder) : answer
    }
  }
}
