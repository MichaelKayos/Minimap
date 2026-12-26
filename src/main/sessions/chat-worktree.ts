/**
 * Ein neuer Worktree für einen nativen Chat: für den Dialog (`newSession.provision`) mit der Vorschau, die der Nutzer
 * sah, und für einen Start vom Handy (`src/main/remote-control/worktrees.ts`) mit den Namen, die jetzt frei sind.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { ChatWorktreeRequest } from '../../shared/contract/new-session'
import { messages } from '../../shared/i18n/current'
import type { WorktreeForm } from '../../shared/new-session'
import type { WindowConnection } from '../ports/connection'
import type { WorktreeSubject } from '../ports/git-worktrees'
import { provisionChatWorktree, type NewSessionDependencies } from './new-session'

export interface ChatWorktreeParts extends NewSessionDependencies {
  chatAllowed?: (root: string, folder: string, providerId: string) => boolean
  worktrees: NewSessionDependencies['worktrees'] & {
    form(environmentPath: string, subject: WorktreeSubject): Promise<WorktreeForm>
  }
}

interface Provision {
  worktree: ChatWorktreeRequest['worktree']
  fromMain?: boolean
  /** Der Branch eines Pull Requests, den er auscheckt; `base` ist dann dessen Commit und steht nicht zur Wahl. */
  pullRequestBranch?: string
  /** Den Branch gibt es schon; der Worktree checkt ihn aus, wie er ist. */
  existingBranch?: boolean
  /** Das Fenster, dem der Start gehört. */
  page: WindowConnection
  signal: AbortSignal
  permitted: (path: string) => boolean
}

const invalid = (message: string) => ({ ok: false as const, failure: { kind: 'invalid-input' as const, message } })

/** Legt den gezeigten Worktree an und bereitet ihn vor, solange Basis und Erlaubnis noch gelten. */
export async function provisionShown(
  parts: ChatWorktreeParts,
  root: AbsolutePath,
  { worktree, fromMain, pullRequestBranch, existingBranch, page, signal, permitted }: Provision
) {
  if (!permitted(worktree.expected.path)) return invalid(messages().failures.common.executionDenied)
  const form = await parts.worktrees.form(root, { ticket: worktree.ticket, feature: worktree.feature, fromMain })
  const based = pullRequestBranch !== undefined || form.bases.includes(worktree.base)
  if (!based || !permitted(worktree.expected.path) || signal.aborted) {
    const { worktreeFailed, worktreeReasons } = messages().failures.newSession
    return invalid(worktreeFailed(worktreeReasons.unavailable))
  }
  const request = { ...worktree, ...(pullRequestBranch !== undefined && { pullRequestBranch, existingBranch }) }
  return provisionChatWorktree(parts, root, request, page, signal, permitted)
}
