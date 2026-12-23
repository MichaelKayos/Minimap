import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { InboxSetupCommand, InboxSetupFile, InboxSetupResult } from '../../shared/agent-inbox/project-setup'
import type { InboxProfile, Owned } from '../ports/inbox-profile'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { InboxRoot } from './inbox-root'
import { setupTemplates, type Template } from './setup-content'

type Scope = Pick<InboxRoot, 'root' | 'id'>
type Plan = { file: InboxSetupFile; version?: string }
type Work = { files: EnvironmentFiles; root: AbsolutePath; live: () => boolean }
const unavailable = { reason: 'unavailable' } as const
const stale = { reason: 'stale' } as const
const failed = { reason: 'failed' } as const
const options = { maxBytes: 65536 }

async function safeParents({ files, root }: Work, path: string, create = false) {
  let current = ROOT_ENTRY
  for (const part of path.split('/').slice(0, -1)) {
    const entry = childEntry(current, part)
    if (!entry) return false
    current = entry
    const kind = await files.kind(root, entry, { follow: false })
    if (kind === 'folder') continue
    if (typeof kind === 'string' || kind.reason !== 'missing') return false
    if (!create) return true
    const made = await files.makeFolder(root, entry)
    if (typeof made !== 'string' || (await files.kind(root, entry, { follow: false })) !== 'folder') return false
  }
  return true
}

function pathOf(template: Template) {
  return childEntry(ROOT_ENTRY, ...template.path.split('/'))
}
function appendRule(text: string) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  return (text && !text.endsWith('\n') ? eol : '') + '/.minimap/chats/' + eol
}

async function inspect(work: Work, item: Template, owned?: Owned): Promise<Plan> {
  const preserved: Plan = { file: { ...item, status: 'preserved' } }
  const entry = pathOf(item)
  if (!entry || !(await safeParents(work, item.path))) return preserved
  const { root, files } = work
  const kind = await files.kind(root, entry, { follow: false })
  if (typeof kind !== 'string') return kind.reason === 'missing' ? { file: { ...item, status: 'missing' } } : preserved
  if (kind !== 'file') return preserved
  const read = await files.readText(root, entry, options)
  if ('reason' in read) return preserved
  const { text, version } = read
  if (owned?.hash === files.hash.sha256OfText(text)) return { file: { ...item, status: 'managed' }, version }
  if (
    !owned &&
    item.group === 'ignore' &&
    !text.split(/\r?\n/).some((line) => /^\/?\.minimap\/chats\/?$/.test(line.trim()))
  ) {
    return { file: { ...item, content: appendRule(text), status: 'append' }, version }
  }
  return { ...preserved, version }
}

async function install(work: Work, plan: Plan, entry: EntryPath) {
  const { root, files, live } = work
  const { file, version } = plan
  if (!(await safeParents(work, file.path, true)) || !live()) return
  if (version !== undefined) {
    const update = await files.update(root, entry, (text) => (live() ? text + file.content : undefined), {
      ...options,
      expect: { version }
    })
    if ('reason' in update || !update.written) return
    return { hash: files.hash.sha256OfText(update.text), prior: update.text.length - file.content.length }
  }
  const result = await files.createExclusive(root, entry, file.content, async () => live(), 'atomic')
  if ('reason' in result) return
  return { hash: files.hash.sha256OfText(file.content) }
}

async function revoke(work: Work, plan: Plan, entry: EntryPath, owned: Owned) {
  const { root, files, live } = work
  if (!plan.version || !(await safeParents(work, plan.file.path)) || !live()) return false
  const expect = { version: plan.version }
  if (owned.prior === undefined) return (await files.remove(root, entry, { expect })) === 'removed'
  // Nur die von Minimap angehängte Zeile einschließlich ihres Trenners zurücknehmen.
  const result = await files.update(
    root,
    entry,
    (text) => {
      const previous = text.slice(0, owned.prior)
      if (!live() || plan.file.group !== 'ignore' || previous + appendRule(previous) !== text) return
      return previous
    },
    { ...options, expect }
  )
  return 'written' in result && result.written
}

type Action = Exclude<InboxSetupCommand, { action: 'preview' }>
async function change(work: Work, plan: Plan, state: Record<string, Owned>, action: Action) {
  const { file } = plan
  if (!action.groups.includes(file.group)) return 'skip'
  const entry = pathOf(file)
  if (!entry || !work.live()) return 'failed'
  if (action.action === 'install' && (file.status === 'missing' || file.status === 'append')) {
    const saved = await install(work, plan, entry)
    if (!saved) return 'failed'
    state[file.path] = saved
    return 'changed'
  }
  const owned = state[file.path]
  if (action.action !== 'revoke' || !owned || file.status !== 'managed') return 'skip'
  if (!(await revoke(work, plan, entry, owned))) return 'failed'
  delete state[file.path]
  return 'changed'
}

export async function projectSetup(
  files: EnvironmentFiles,
  data: InboxProfile,
  { id, root }: Scope,
  command: InboxSetupCommand,
  live: () => boolean
): Promise<InboxSetupResult> {
  const work = { root, files, live }
  const state = data.setup(id)
  if (!state) return unavailable
  const plans = await Promise.all(setupTemplates().map((template) => inspect(work, template, state[template.path])))
  const token = files.hash.sha256OfText(JSON.stringify([id, root, plans]))
  if (!live()) return unavailable
  if (command.action === 'preview') return { state: 'preview', token, files: plans.map((plan) => plan.file) }
  if (command.token !== token) return stale
  let count = 0
  for (const plan of plans) {
    const changed = await change(work, plan, state, command)
    if (changed === 'skip') continue
    if (changed === 'failed' || !data.saveSetup(id, state) || JSON.stringify(data.setup(id)) !== JSON.stringify(state))
      return failed
    count++
  }
  return { state: 'done', count }
}
