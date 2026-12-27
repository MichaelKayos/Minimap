import type { Session } from '../../shared/session'
import type { PathPlatform } from '../../shared/path-containment'
import { containsPath } from '../../shared/path-containment'
import { messages } from '../../shared/i18n/current'
import type { PromptRequest } from '../workflows'
import type { DialogHost } from '../ports/host-dialog'
import type { Sessions } from '../sessions'
import type { Terminals } from '../terminal'
import { targetSession } from './workflow-prompt'

export interface ConsentParts {
  dialog: Pick<DialogHost, 'message'>
  platform: PathPlatform
  list: Pick<Sessions, 'environmentSessions' | 'isHiddenSession' | 'listedAfresh' | 'schedulePush'>
  terminals: Pick<Terminals, 'terminalOwner' | 'beginPrompt' | 'endPrompt' | 'isStopping' | 'terminalForInput'>
}

function sameFolder(expected: string, actual: string, platform: PathPlatform) {
  return containsPath(expected, actual, platform) && containsPath(actual, expected, platform)
}

/** Eine Session aus einem Worktree ist kein Treffer für das Hauptprojekt und umgekehrt. */
function inWorkspace(session: Session, request: PromptRequest, platform: PathPlatform) {
  const root = request.cwd ?? request.environment
  if (!sameFolder(root, session.cwd, platform)) return false
  if (!request.cwd) return session.worktree === undefined
  return !!session.worktree && sameFolder(root, session.worktree, platform)
}

export async function resolveSession(parts: ConsentParts, request: PromptRequest) {
  const all = await parts.list.environmentSessions(request.environment, { fresh: true })
  const id = targetSession(all, request.target)
  const session = all.find((s) => s.id === id)
  if (!session || !inWorkspace(session, request, parts.platform)) return undefined
  if (await parts.list.isHiddenSession(session.id)) return undefined
  const owner = parts.terminals.terminalOwner(session.id)
  if (owner ? owner.id !== request.page.id || session.location !== 'app' : session.location === 'app') return undefined
  return {
    id: session.id,
    title: session.title,
    cwd: session.cwd,
    location: session.location,
    lastActivity: session.lastActivity,
    account: session.account ?? session.providerId
  }
}

type Resolved = NonNullable<Awaited<ReturnType<typeof resolveSession>>>
export async function stillSelected(parts: ConsentParts, request: PromptRequest, original: Resolved, attached = false) {
  const current = await resolveSession(parts, request)
  if (!current || current.id !== original.id || current.title !== original.title || current.cwd !== original.cwd)
    return false
  if (attached)
    return current.location === 'app' && (original.location !== 'app' || current.lastActivity === original.lastActivity)
  return current.location === original.location && current.lastActivity === original.lastActivity
}

export async function confirmSession(parts: ConsentParts, request: PromptRequest, session: Resolved, prompt: string) {
  if (request.reuse?.level !== 'full' || request.readOnly) return false
  const t = messages().workflows.canvas.fields
  const { runId, nodeId, invocationId } = request.reuse
  const detail = [
    t.reuseWarning,
    t.reuseTask + ' · ' + runId + ' / ' + nodeId + ' / ' + invocationId,
    t.session + ' · ' + (session.title ? session.title + ' · ' : '') + session.id,
    t.reuseFolder + ' · ' + session.cwd,
    t.rights + ' · ' + t.levels.full,
    '',
    t.instructions,
    prompt
  ].join('\n')
  const choice = await parts.dialog.message(request.page, {
    kind: 'warning',
    message: t.reuseTitle,
    detail,
    buttons: [t.reuseCancel, t.reuseConfirm],
    cancelId: 0,
    defaultId: 0
  })
  return choice === 1
}
