import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import type { PersonalTarget, PrResult, PullRequest } from '../../shared/pull-requests'
import type { PersonalGit } from '../ports/personal-git'
import type { PrParts, createPullRequests } from './index'

type Service = Pick<ReturnType<typeof createPullRequests>, 'list' | 'create'>
type Result = PrResult<PersonalTarget>
interface Scope {
  parts: PrParts
  root: AbsolutePath
  git: PersonalGit
  service: Service
  key: string
}
const binding = v.object({ username: v.string(), contextId: v.string(), id: v.string(), version: v.string() })
type Binding = v.InferOutput<typeof binding>
const unavailable = { reason: 'unavailable' } as const
const conflict = { reason: 'conflict' } as const

async function version(parts: PrParts, path: AbsolutePath, id: string) {
  const entry = childEntry(ROOT_ENTRY, '.minimap', 'pull-requests', id + '.md')
  if (!entry) return
  const read = await parts.files.readText(path, entry)
  return 'text' in read ? read.version : undefined
}

// Eine wiederholte Anlage im selben Projekt greift auch nach Teilfehlern denselben Vorgang auf.
function operation(hex: string) {
  return [hex.slice(0, 8), hex.slice(8, 12), '4' + hex.slice(13, 16), 'a' + hex.slice(17, 20), hex.slice(20, 32)].join(
    '-'
  )
}

async function provision(scope: Scope, path: AbsolutePath, username: string): Promise<PrResult<Binding>> {
  const { parts, root, key, service } = scope
  const branch = 'workspaces/' + username
  const operationId = operation(parts.files.hash.sha256OfText(JSON.stringify([key, branch])))
  const draft = await parts.workContexts
    .as({ kind: 'user' })
    .create(root, { operationId, title: branch, entries: [], provenance: { origin: 'user' } })
  if (!('value' in draft)) return unavailable
  const contextId = draft.value.id
  const assignment = await parts.workContexts.assign(root, contextId, path)
  if (!('value' in assignment)) return conflict
  const created = await service.create(root, {
    title: branch,
    contextId,
    base: 'main',
    branch,
    tickets: [],
    description: '',
    reuse: true
  })
  if ('reason' in created) return created
  const id = created.value.id
  const original = await version(parts, path, id)
  if (!original) return unavailable
  const value = { username, contextId, id, version: original }
  const saved = parts.prProfile.records.change((previous) =>
    previous?.[key] ? undefined : { ...previous, [key]: value }
  )
  return saved === 'saved' ? { value } : unavailable
}

async function assigned(scope: Scope, path: AbsolutePath, saved: Binding) {
  const links = await scope.parts.workContexts.assignments(scope.root)
  if (!('value' in links)) return false
  return links.value.some(
    (link) => link.contextId === saved.contextId && link.path === path && link.status === 'present'
  )
}
function matches(saved: Binding, path: AbsolutePath, pr: PullRequest) {
  return pr.worktree === path && pr.branch === 'workspaces/' + saved.username && pr.contextId === saved.contextId
}
async function advance(scope: Scope, path: AbsolutePath, saved: Binding, pr: PullRequest): Promise<Result> {
  const { parts, root } = scope
  if (!matches(saved, path, pr)) return conflict
  if (pr.closed || pr.merged || !pr.local) return { reason: 'blocked' }
  const target = await parts.workContexts.as({ kind: 'user' }).read(root, saved.contextId)
  if (!('value' in target) || (target.value.state ?? 'active') !== 'active') return { reason: 'blocked' }
  return synchronize(scope, path, saved, pr)
}
async function synchronize(scope: Scope, path: AbsolutePath, saved: Binding, pr: PullRequest): Promise<Result> {
  if (!(await assigned(scope, path, saved))) return conflict
  const { parts, root, git } = scope
  const { username } = saved
  const branch = 'workspaces/' + username
  const lease = await parts.git.nativeFolders.claimWriter(root, path, { kind: 'git' })
  if ('reason' in lease) return { value: { username, pr, sync: 'busy' } }
  try {
    const clean = (await version(parts, path, pr.id)) === saved.version
    const permitted = (await lease.value.checkWriters?.()) ?? (() => true)
    const result = await git.advance(path, branch, clean ? pr.id : undefined, permitted)
    return 'reason' in result ? result : { value: { username, pr, sync: result.value } }
  } finally {
    lease.value.dispose()
  }
}

async function resolve(scope: Scope): Promise<Result> {
  const { parts, key } = scope
  const read = parts.prProfile.records.read()
  if ('reason' in read) return unavailable
  const saved = v.safeParse(v.optional(binding), read.value?.[key])
  if (!saved.success) return unavailable
  return prepare(scope, saved.output)
}
async function prepare(scope: Scope, saved: Binding | undefined): Promise<Result> {
  const { root, git } = scope
  const username = saved?.username ?? (await git.username())
  const found = await git.checkout(root, username)
  if ('reason' in found) return saved && found.reason === 'unsupported' ? unavailable : found
  if (found.value === root) return conflict
  const result = saved ? { value: saved } : await provision(scope, found.value, username)
  if ('reason' in result) return result
  return readTarget(scope, found.value, result.value)
}
async function readTarget(scope: Scope, path: AbsolutePath, saved: Binding): Promise<Result> {
  const list = await scope.service.list(scope.root)
  if ('reason' in list) return list
  const pr = list.value.items.find((item) => item.id === saved.id)
  return pr ? advance(scope, path, saved, pr) : { reason: 'missing' }
}

export async function ensurePersonal(parts: PrParts, root: AbsolutePath, service: Service): Promise<Result> {
  const git = parts.ports.prPersonalGit
  if (!git) return unavailable
  try {
    const bound = await parts.workContexts.projectId(root)
    if (!('value' in bound)) return unavailable
    const key = 'workspace:' + bound.value
    return await git.once(key, () => resolve({ root, parts, git, key, service }))
  } catch {
    return unavailable
  }
}
