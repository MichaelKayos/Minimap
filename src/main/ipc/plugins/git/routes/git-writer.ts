import { gitFolder } from '../../../../../shared/git/worktrees'
import { needsSessionGuard, type GitAction } from '../../../../../shared/git/git-actions'
import { messages } from '../../../../../shared/i18n/current'
import type { DialogHost } from '../../../../ports/host-dialog'
import type { NativeFolders } from '../../../../ports/native-folders'
import type { GitActionsRouteParts } from './git-actions'
import type { GitCli } from '../../../../ports/git-cli'
import type { CheckoutLease } from '../../../../ports/native-folders'

/** Wie die Leiste selbst nennt die Rückfrage den konkreten Git-Schritt. */
function operation(action: GitAction) {
  const words = messages().gitActions.operations
  if (action.kind === 'switch') return words.switch(action.branch)
  if (action.kind === 'track') return words.switch(action.remote + '/' + action.branch)
  if (action.kind === 'pull') return words.pull(action.mode)
  if (action.kind === 'stash-apply' || action.kind === 'stash-pop') return words.apply(action.index)
  if (action.kind === 'stash-push') return words.stash
  if (action.kind === 'discard') return words.discard(action.tracked.length + action.untracked.length)
  if (action.kind === 'abort') return words.abort(action.operation)
  if (action.kind === 'continue') return words.continue(action.operation)
  return messages().nativeChat.writer.git
}

async function checkoutState(cli: Pick<GitCli, 'status'>, root: string) {
  const reply = await cli.status(root)
  return 'reason' in reply || reply.exitCode !== 0 || !reply.stdout.startsWith('# branch.oid ')
    ? undefined
    : reply.stdout
}

function bindApproval(
  lease: CheckoutLease,
  cli: Pick<GitCli, 'status'>,
  root: string,
  approved: string
): CheckoutLease {
  return {
    dispose: () => lease.dispose(),
    async checkWriters() {
      if ((await checkoutState(cli, root)) !== approved) return () => false
      return lease.checkWriters?.() ?? (() => false)
    }
  }
}

/** I4: Die Vorschau im Renderer ist keine Freigabe. Die Belegung gilt für die
 * aufgelöste Arbeitskopie bis zum Ende dieser einen Aktion, auch beim Abbruch. */
export function gitWriterAuthorization(
  folders: Pick<NativeFolders, 'claimWriter'>,
  dialog: Pick<DialogHost, 'message'>,
  cli: Pick<GitCli, 'status'>
): NonNullable<GitActionsRouteParts['authorize']> {
  return async (_folder, root, action, caller, page) => {
    if (!needsSessionGuard(action.kind)) return { dispose() {} }
    const current = () => caller.current?.() !== false && !page.isClosed() && !page.isLoading() && !page.isCrashed()
    if (!current()) return 'cancelled'
    const path = gitFolder(root)
    let declined = false
    let approved: string | undefined
    const claim = await folders.claimWriter(path, path, {
      kind: 'git',
      async confirmGitWrite(folder, owners) {
        if (!current()) return false
        const state = await checkoutState(cli, root)
        if (!state || !current()) return false
        const words = messages().nativeChat.writer
        const names = owners.map(({ kind, label }) =>
          label ? words[kind] + ' · ' + label.replace(/[\r\n]/g, ' ') : words[kind]
        )
        const answer = await dialog.message(page, {
          kind: 'warning',
          message: operation(action),
          detail: [folder, ...names, '', words.gitRisk].join('\n'),
          buttons: [words.gitCancel, words.gitContinue],
          cancelId: 0,
          defaultId: 0
        })
        declined = answer !== 1 || !current()
        if (!declined) approved = state
        return !declined
      }
    })
    if ('reason' in claim) return declined ? 'cancelled' : 'busy'
    return approved ? bindApproval(claim.value, cli, root, approved) : claim.value
  }
}
