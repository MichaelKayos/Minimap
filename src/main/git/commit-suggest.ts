/**
 * Commit-Nachricht aus dem vorgemerkten Diff von `claude -p` vorschlagen lassen
 * (git-integration/07, I10): liest `git diff --cached` im Hauptordner, reicht
 * den gekürzten Diff über `stdin` an `platform.printClaude` weiter (ohne Shell,
 * ohne Konfigurationsänderung) und liefert einen geschlossenen Grund statt
 * einer Ausnahme. Höchstens ein Lauf je Ordner; `cancel` beendet über
 * `AbortSignal`.
 */
import type path from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import {
  buildCommitSuggestPrompt,
  CLAUDE_SUGGEST_ARGS,
  cleanSuggestedMessage,
  MAX_SUGGEST_OUTPUT_CHARS,
  SUGGEST_TIMEOUT_MS,
  type CommitSuggestOutcome,
  type CommitSuggestReason
} from '../../shared/git/commit-suggest'
import { locateGit } from '../../shared/git/git-location'
import { pathRulesFor } from './path-rules'
import { isWorktreeGitDir } from '../../shared/git/repo-path'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { ClaudePrintResult, ClaudeProcess } from '../ports/claude-cli'
import type { GitBarCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'

interface CommitSuggestParts {
  cli: Pick<GitBarCli, 'stagedDiff'>
  files: GitFiles
  print?: ClaudeProcess['printClaude'] | undefined
  platform: PathPlatform
  paths?: path.PlatformPath
  now?: () => number
  timeoutMs?: number
}

const fail = (reason: CommitSuggestReason): CommitSuggestOutcome => ({ ok: false, reason })

function mapPrintReason(result: Extract<ClaudePrintResult, { reason: string }>): CommitSuggestReason {
  if (result.reason === 'not-installed' || result.reason === 'unsupported') return 'claude-missing'
  if (result.reason === 'canceled') return 'cancelled'
  if (result.reason === 'timeout') return 'timeout'
  return 'failed'
}

export function createCommitSuggest(parts: CommitSuggestParts) {
  const busy = new Set<string>()
  const running = new Map<string, { page: number; controller: AbortController }>()
  const runKey = (page: number, requestId: number): string => `${page}:${requestId}`
  const paths = parts.paths ?? pathRulesFor(parts.platform)
  const now = parts.now ?? Date.now
  const timeoutMs = parts.timeoutMs ?? SUGGEST_TIMEOUT_MS

  async function checkoutRoot(folder: AbsolutePath): Promise<string | 'no-repo' | 'worktree'> {
    const location = await locateGit(folder, parts.files, paths).catch(() => undefined)
    if (!location) return 'no-repo'
    return location.gitDir && isWorktreeGitDir(location.gitDir) ? 'worktree' : location.folder
  }

  async function runInRepo(repo: string, signal: AbortSignal): Promise<CommitSuggestOutcome> {
    const diffRun = await parts.cli.stagedDiff(repo)
    if (signal.aborted) return fail('cancelled')
    if ('reason' in diffRun || diffRun.exitCode !== 0) return fail('failed')
    if (diffRun.stdout.trim() === '') return fail('nothing-staged')

    let collected = ''
    const result = await parts.print!(
      CLAUDE_SUGGEST_ARGS,
      {
        cwd: repo,
        stdin: buildCommitSuggestPrompt(diffRun.stdout),
        deadline: now() + timeoutMs,
        signal
      },
      (chunk) => {
        if (collected.length < MAX_SUGGEST_OUTPUT_CHARS) {
          collected += chunk.slice(0, MAX_SUGGEST_OUTPUT_CHARS - collected.length)
        }
      }
    )
    if ('reason' in result) return fail(mapPrintReason(result))
    if (signal.aborted) return fail('cancelled')
    if (result.exitCode !== 0) return fail('failed')
    const message = cleanSuggestedMessage(collected)
    return message ? { ok: true, message } : fail('empty')
  }

  /** Schlägt eine Commit-Nachricht für die vorgemerkten Änderungen im Ordner vor. */
  async function suggest(folder: AbsolutePath, page: number, requestId: number): Promise<CommitSuggestOutcome> {
    if (!parts.print) return fail('claude-missing')
    const key = folderKey(folder, parts.platform)
    if (busy.has(key)) return fail('busy')
    busy.add(key)
    const id = runKey(page, requestId)
    const controller = new AbortController()
    running.set(id, { page, controller })
    try {
      const root = await checkoutRoot(folder)
      if (root === 'no-repo' || root === 'worktree') return fail(root)
      return await runInRepo(root, controller.signal)
    } catch {
      return fail('failed')
    } finally {
      running.delete(id)
      busy.delete(key)
    }
  }

  /** Bricht einen laufenden Vorschlag dieses Fensters über sein `AbortSignal` ab. */
  function cancel(page: number, requestId: number): void {
    running.get(runKey(page, requestId))?.controller.abort()
  }

  /** Bricht alle laufenden Vorschläge dieses Fensters ab (beim Schließen oder Neuladen). */
  function cancelPage(page: number): void {
    for (const entry of running.values()) if (entry.page === page) entry.controller.abort()
  }

  /** Bricht alle noch laufenden Vorschläge ab (Abbau der Route). */
  function dispose(): void {
    for (const entry of running.values()) entry.controller.abort()
  }

  return { suggest, cancel, cancelPage, dispose }
}
