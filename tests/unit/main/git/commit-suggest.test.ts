import { describe, expect, it, vi } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { createCommitSuggest as createWithCalls } from '@src/main/git/commit-suggest'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import type { AgentCliResult } from '@src/main/ports/agent-cli'
import type { ClaudePrintOptions } from '@src/main/ports/claude-cli'
import type { GitFiles } from '@src/main/ports/git-files'
import { absolutePath } from '@src/shared/brands'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

const repoFiles: GitFiles = {
  kind: async (at) => (at === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}

const worktreeFiles: GitFiles = {
  kind: async (at) => (at === '/wt/.git' ? 'file' : undefined),
  readText: async () => 'gitdir: /repo/.git/worktrees/wt\n'
}

/** Der echte Startdienst über `print` (`claude -p`), wie ihn der Zusammenbau gibt (cli-aufrufe/03). */
type Parts = Omit<Parameters<typeof createWithCalls>[0], 'calls'> & { print?: ClaudeProcess['printClaude'] }
const createCommitSuggest = ({ print, ...parts }: Parts) =>
  createWithCalls({ ...parts, calls: print && (() => cliCallsOver(print)) })

const SAMPLE_DIFF = 'diff --git a/a.ts b/a.ts\n+export const ok = true\n'

describe('createCommitSuggest (git-integration/07)', () => {
  it('nennt ein im Projekt ausgeschaltetes Standardkonto als Grund und liest keinen Diff (mehrere-konten/18)', async () => {
    const cli = fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) })
    const calls = () => ({ reason: 'account-off' as const })
    const suggest = createWithCalls({
      ...{ cli, files: repoFiles, calls, platform: 'posix', promptText: catalogueTexts('de') }
    })
    expect(await suggest.suggest(absolutePath('/repo'), 1, 1)).toEqual({ ok: false, reason: 'account-off' })
  })
  it('liest den vorgemerkten Diff, ruft claude -p auf und liefert die bereinigte Nachricht', async () => {
    const calls: { args: readonly string[]; options: ClaudePrintOptions }[] = []
    const suggest = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: async (args, options, stdout) => {
        calls.push({ args, options })
        stdout('```\nGit-Leiste: Vorschlag ergänzt\n```\n')
        return { exitCode: 0, stderr: '' }
      },
      platform: 'posix',
      promptText: catalogueTexts('en'),
      now: () => 10_000,
      timeoutMs: 30_000
    })

    const result = await suggest.suggest(absolutePath('/repo'), 1, 1)
    expect(result).toEqual({ ok: true, message: 'Git-Leiste: Vorschlag ergänzt' })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.args).toEqual(['-p'])
    expect(calls[0]!.options.cwd).toBe('/repo')
    expect(calls[0]!.options.stdin).toContain(SAMPLE_DIFF)
    expect(calls[0]!.options.deadline).toBe(40_000)
  })

  it('meldet claude-missing, wenn print fehlt oder claude nicht installiert ist', async () => {
    const withoutPrint = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: undefined,
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await withoutPrint.suggest(absolutePath('/repo'), 1, 1)).toEqual({ ok: false, reason: 'claude-missing' })

    const notInstalled = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: async () => ({ reason: 'not-installed' }),
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await notInstalled.suggest(absolutePath('/repo'), 1, 2)).toEqual({ ok: false, reason: 'claude-missing' })
  })

  it('meldet no-repo außerhalb eines Repos und worktree in einem Worktree', async () => {
    const print = vi.fn<NonNullable<Parameters<typeof createCommitSuggest>[0]['print']>>()
    const noRepo = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: { kind: async () => undefined, readText: async () => undefined },
      print,
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await noRepo.suggest(absolutePath('/kein-repo'), 1, 1)).toEqual({ ok: false, reason: 'no-repo' })

    const inWorktree = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: worktreeFiles,
      print,
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await inWorktree.suggest(absolutePath('/wt'), 1, 2)).toEqual({ ok: false, reason: 'worktree' })
    expect(print).not.toHaveBeenCalled()
  })

  it('meldet nothing-staged, wenn nichts vorgemerkt ist, ohne claude zu starten', async () => {
    const print = vi.fn<NonNullable<Parameters<typeof createCommitSuggest>[0]['print']>>()
    const suggest = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput('   \n') }),
      files: repoFiles,
      print,
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await suggest.suggest(absolutePath('/repo'), 1, 1)).toEqual({ ok: false, reason: 'nothing-staged' })
    expect(print).not.toHaveBeenCalled()
  })

  it('bricht den laufenden claude-Prozess über AbortSignal ab und meldet cancelled', async () => {
    let seenSignal: AbortSignal | undefined
    const suggest = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: (_args, options) =>
        new Promise<AgentCliResult>((resolve) => {
          seenSignal = options.signal
          options.signal.addEventListener('abort', () => resolve({ reason: 'canceled' }), { once: true })
        }),
      platform: 'posix',
      promptText: catalogueTexts('en')
    })

    const running = suggest.suggest(absolutePath('/repo'), 2, 7)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(seenSignal?.aborted).toBe(false)

    suggest.cancel(2, 7)
    expect(seenSignal?.aborted).toBe(true)
    expect(await running).toEqual({ ok: false, reason: 'cancelled' })
  })

  it('meldet busy bei parallelem Aufruf im selben Ordner', async () => {
    let finish!: (result: AgentCliResult) => void
    const suggest = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: (_args, _options, stdout) =>
        new Promise<AgentCliResult>((resolve) => {
          finish = (res) => {
            stdout('Nachricht')
            resolve(res)
          }
        }),
      platform: 'posix',
      promptText: catalogueTexts('en')
    })

    const first = suggest.suggest(absolutePath('/repo'), 1, 1)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(await suggest.suggest(absolutePath('/repo'), 1, 2)).toEqual({ ok: false, reason: 'busy' })

    finish({ exitCode: 0, stderr: '' })
    expect(await first).toEqual({ ok: true, message: 'Nachricht' })
  })

  it('übersetzt Timeout, leere Ausgabe und Fehler in geschlossene Gründe', async () => {
    const timedOut = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: async () => ({ reason: 'timeout' }),
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await timedOut.suggest(absolutePath('/repo'), 1, 1)).toEqual({ ok: false, reason: 'timeout' })

    const empty = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: async (_args, _options, stdout) => {
        stdout('   \n')
        return { exitCode: 0, stderr: '' }
      },
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await empty.suggest(absolutePath('/repo'), 1, 2)).toEqual({ ok: false, reason: 'empty' })

    const failed = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: async () => ({ exitCode: 1, stderr: 'auth error' }),
      platform: 'posix',
      promptText: catalogueTexts('en')
    })
    expect(await failed.suggest(absolutePath('/repo'), 1, 3)).toEqual({ ok: false, reason: 'failed' })
  })

  it('cancelPage und dispose brechen laufende Vorschläge ab und geben busy frei', async () => {
    const signals: AbortSignal[] = []
    const suggest = createCommitSuggest({
      cli: fakeGitCli({ stagedDiff: gitOutput(SAMPLE_DIFF) }),
      files: repoFiles,
      print: (_args, options) =>
        new Promise<AgentCliResult>((resolve) => {
          signals.push(options.signal)
          options.signal.addEventListener('abort', () => resolve({ reason: 'canceled' }), { once: true })
        }),
      platform: 'posix',
      promptText: catalogueTexts('en')
    })

    const first = suggest.suggest(absolutePath('/repo'), 3, 1)
    await new Promise((resolve) => setTimeout(resolve, 0))
    suggest.cancelPage(99)
    expect(signals[0]?.aborted).toBe(false)
    suggest.cancelPage(3)
    expect(await first).toEqual({ ok: false, reason: 'cancelled' })

    const second = suggest.suggest(absolutePath('/repo'), 4, 2)
    await new Promise((resolve) => setTimeout(resolve, 0))
    suggest.dispose()
    expect(await second).toEqual({ ok: false, reason: 'cancelled' })
  })
})
