/**
 * Commit-Nachricht aus dem vorgemerkten Diff von `claude -p` vorschlagen lassen
 * (git-integration/07, I10): liest `git diff --cached` im Hauptordner, reicht
 * den gekürzten Diff über `stdin` an `claude -p` weiter, gestartet vom Startdienst über den Weg
 * `claude.commit-suggestion` (ohne Shell, ohne Konfigurationsänderung; cli-aufrufe/03), und liefert einen
 * geschlossenen Grund statt einer Ausnahme. Höchstens ein Lauf je Ordner; `cancel` beendet über
 * `AbortSignal`.
 */
import type path from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import type { ProjectStop } from '../../shared/cli-calls/types'
import {
  buildCommitSuggestPrompt,
  cleanSuggestedMessage,
  MAX_SUGGEST_OUTPUT_CHARS,
  SUGGEST_TIMEOUT_MS,
  type CommitSuggestOutcome,
  type CommitSuggestReason
} from '../../shared/git/commit-suggest'
import { locateGit } from '../../shared/git/git-location'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { pathRulesFor } from '../platform'
import { isWorktreeGitDir } from '../../shared/git/repo-path'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { StartRefusal } from '../../shared/cli-calls/types'
import type { AgentCliResult, CliCalls } from '../ports/agent-cli'
import type { GitBarCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'

type Calls = Pick<CliCalls, 'pipes' | 'start'>

interface CommitSuggestParts {
  cli: Pick<GitBarCli, 'stagedDiff'>
  files: GitFiles
  /** Der Startdienst im Standardkonto des Ordners (mehrere-konten/08); ohne Pipes kein Vorschlag (`claude-missing`). */
  calls?: ((folder: AbsolutePath) => Calls | { reason: ProjectStop } | undefined) | undefined
  /** Die Texte des Katalogs der Prompts in der Sprache der App (cli-aufrufe/22). */
  promptText: PromptTextOf
  platform: PathPlatform
  paths?: path.PlatformPath
  now?: () => number
  timeoutMs?: number
}

const fail = (reason: CommitSuggestReason): CommitSuggestOutcome => ({ ok: false, reason })

type StartReason = Extract<AgentCliResult, { reason: string }>['reason'] | StartRefusal

/** Ein Grund des Starts als Grund des Vorschlags; einer des Startdiensts (`program-missing`) wie ein fehlendes Claude. */
function mapPrintReason({ reason }: { reason: StartReason }): CommitSuggestReason {
  if (reason === 'not-installed' || reason === 'unsupported' || reason === 'program-missing') return 'claude-missing'
  if (reason === 'canceled') return 'cancelled'
  if (reason === 'timeout') return 'timeout'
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

  /** Der vorgemerkte Diff oder warum es keinen gibt. */
  async function stagedDiff(repo: string, signal: AbortSignal): Promise<string | CommitSuggestOutcome> {
    const diffRun = await parts.cli.stagedDiff(repo)
    if (signal.aborted) return fail('cancelled')
    if ('reason' in diffRun || diffRun.exitCode !== 0) return fail('failed')
    return diffRun.stdout.trim() === '' ? fail('nothing-staged') : diffRun.stdout
  }

  async function runInRepo(calls: Calls, repo: string, signal: AbortSignal): Promise<CommitSuggestOutcome> {
    const diff = await stagedDiff(repo, signal)
    if (typeof diff !== 'string') return diff

    let collected = ''
    const input = { kind: 'stdin-text', value: buildCommitSuggestPrompt(diff, parts.promptText) } as const
    const result = await calls.start(
      'claude.commit-suggestion',
      { values: {}, input },
      { cwd: repo, deadline: now() + timeoutMs, signal },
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
    const calls = parts.calls?.(folder)
    if (calls && 'reason' in calls) return fail(calls.reason)
    if (!calls?.pipes) return fail('claude-missing')
    const key = folderKey(folder, parts.platform)
    if (busy.has(key)) return fail('busy')
    busy.add(key)
    const id = runKey(page, requestId)
    const controller = new AbortController()
    running.set(id, { page, controller })
    try {
      const root = await checkoutRoot(folder)
      if (root === 'no-repo' || root === 'worktree') return fail(root)
      return await runInRepo(calls, root, controller.signal)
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
