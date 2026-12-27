import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { gitdirTarget, locateGit, repositoryRootOf } from '../../shared/git/git-location'
import { parseWorktreeList } from '../../shared/git/worktree-output'
import type { GitFiles } from '../ports/git-files'
import type { GitInbox } from '../ports/git'
import type { InboxHost, InboxResult } from '../ports/inbox-host'
import * as paths from 'node:path'
const { dirname, join, resolve, sep } = paths

export interface RootDependencies {
  host: InboxHost
  desktop: boolean
  gitFiles: GitFiles
  /** Die Worktrees des Repos aus der Gruppe `inbox` des Ports `Git` (architecture/134). */
  listWorktrees: GitInbox['listWorktrees']
}
export interface InboxRoot {
  id: string
  root: AbsolutePath
  context: AbsolutePath
  checkout: string | null
}

const unavailable = { reason: 'unavailable' } as const
const conflict = { reason: 'conflict' } as const

async function linked(parts: RootDependencies, root: AbsolutePath, context: AbsolutePath) {
  const dot = join(context, '.git')
  const target = gitdirTarget((await parts.gitFiles.readText(dot)) ?? '')
  if (!target) return false
  const admin = await parts.host.canonical(resolve(context, target))
  if (!admin || dirname(admin) !== join(root, '.git', 'worktrees')) return false
  const parent = await parts.gitFiles.readText(join(admin, 'commondir'))
  const back = await parts.gitFiles.readText(join(admin, 'gitdir'))
  if (!back || !parent) return false
  const real = parts.host.canonical
  return (
    (await real(resolve(admin, parent.trim()))) === join(root, '.git') &&
    (await real(resolve(admin, back.trim()))) === dot
  )
}

async function gitCheckout(parts: RootDependencies, root: AbsolutePath, context: AbsolutePath) {
  const git = join(root, '.git')
  if ((await parts.gitFiles.kind(join(git, 'index.lock'))) || (await parts.gitFiles.kind(join(git, 'HEAD.lock'))))
    return
  const run = await parts.listWorktrees(root)
  if ('reason' in run) return
  const entries = parseWorktreeList(run.value)
  const main = entries?.[0]
  if (!main || main.bare || !main.head || !/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(main.head)) return
  if ((await parts.host.canonical(main.path)) !== root) return
  if (context !== root && !entries?.some((item) => !item.bare && !item.prunable && resolve(item.path) === context))
    return
  const head = (await parts.gitFiles.readText(join(git, 'HEAD')))?.trim()
  if (head !== (main.branch ? 'ref: refs/heads/' + main.branch : main.head)) return
  return JSON.stringify([main.branch ?? null, main.head])
}

/** Nur ein vom Desktop geöffneter Stamm darf die lokale Zuordnung begründen.
 * Ein Verweis aus einer fremden .git-Datei allein erlaubt keinen Git-Aufruf. */
export async function resolveInboxRoot(parts: RootDependencies, path: AbsolutePath): Promise<InboxResult<InboxRoot>> {
  const context = await parts.host.canonical(path)
  if (!context) return unavailable
  const located = await locateGit(context, parts.gitFiles, paths)
  if (located && (!located.gitDir || located.folder !== context)) return conflict
  const root = located ? await parts.host.canonical(repositoryRootOf(located, sep)) : context
  if (!root) return unavailable
  if (located && (await parts.gitFiles.kind(join(root, '.git'))) !== 'directory') return conflict
  if (context !== root && !(await linked(parts, root, context))) return conflict
  const bound = await parts.host.bind(context, root, !!located, parts.desktop)
  if ('reason' in bound) return bound
  const checkout = located ? await gitCheckout(parts, root, context) : null
  if (checkout === undefined) return unavailable
  return { value: { id: bound.value, context, root, checkout } }
}

// Für laufende Schreibvorgänge prüfen wir weiterhin den vollständigen HEAD.
// Eine Bindung im lokalen Journal übersteht nur Commits auf demselben Branch.
const gitIdentity = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictTuple([v.pipe(v.string(), v.nonEmpty()), v.pipe(v.string(), v.regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/))])
)
export function sameBranch(before: string | null | undefined, after: string | null | undefined) {
  if (before === after) return before !== undefined
  const old = v.safeParse(gitIdentity, before)
  const current = v.safeParse(gitIdentity, after)
  return old.success && current.success && old.output[0] === current.output[0]
}
