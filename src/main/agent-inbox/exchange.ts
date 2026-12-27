import * as v from 'valibot'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { childEntry, ROOT_ENTRY } from '../../shared/brands'
import {
  exchangeCommand,
  type GlobalTemplate,
  type ExchangeAction,
  type ExchangeCommand,
  type ExchangeResult
} from '../../shared/agent-inbox/exchange'
import { agentProfileFile } from '../../shared/agent-profiles/files'
import type { InboxProfile } from '../ports/inbox-profile'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { InboxCoordinator } from './coordinator'
import { saveInboxProfile } from './profile-writer'
import { readAgentProfile } from '../agent-profiles'
import {
  folderSafe,
  historyFolder,
  invalid,
  plainHistory,
  portableFolder,
  projectPath,
  readHistory,
  writeFolder
} from './exchange-history'

type Parts = {
  files: EnvironmentFiles
  data: InboxProfile
  context: AbsolutePath
  coordinator: InboxCoordinator
  live: () => boolean
}
type Work = Parts & { root: AbsolutePath }
const exists = { reason: 'exists' } as const
const outside = { reason: 'outside' } as const
const failed = { reason: 'failed' } as const
const unavailable = { reason: 'unavailable' } as const

function approval(
  work: Work,
  command: ExchangeAction,
  source: unknown,
  title: string,
  messages = 0,
  conflict = false,
  role?: string
) {
  const { token, ...choice } = command
  const digest = work.files.hash.sha256OfText(JSON.stringify([work.root, choice, source]))
  if (!token) return { state: 'preview', title, messages, conflict, token: digest, role } as const
  if (token !== digest || !work.live()) return { reason: 'stale' } as const
}

async function absent(work: Work, path: EntryPath) {
  const kind = await work.files.kind(work.root, path, { follow: false })
  return typeof kind !== 'string' && kind.reason === 'missing'
}

async function checkDestination(work: Work, destination: EntryPath) {
  const parent = childEntry(ROOT_ENTRY, ...destination.split('/').slice(0, -1))
  if (parent === undefined || (parent && !(await folderSafe(work.files, work.root, parent)))) return outside
  if (!(await absent(work, destination))) return exists
}

async function exportHistory(
  work: Work,
  command: Extract<ExchangeAction, { threadId: string }>
): Promise<ExchangeResult> {
  const folder = historyFolder(command.threadId)
  const destination = projectPath(command.path)
  if (!folder || !destination) return outside
  if (command.kind === 'markdown' && !destination.endsWith('.md')) return invalid
  const refusal = await checkDestination(work, destination)
  if (refusal) return refusal
  const input = await readHistory(work.files, work.root, folder)
  if ('reason' in input) return input
  const { history } = input
  const preview = approval(work, command, input.documents, history.thread.title, history.messages.length)
  if (preview) return preview
  if (command.kind === 'markdown') {
    const result = await work.files.createExclusive(
      work.root,
      destination,
      plainHistory(history),
      async () => work.live(),
      'atomic'
    )
    if ('reason' in result) return failed
  } else {
    const result = await writeFolder(work, destination, portableFolder(history, false).documents)
    if (result) return result
  }
  return { state: 'done', id: destination }
}

async function importHistory(
  work: Work,
  command: Extract<ExchangeAction, { kind: 'import' }>
): Promise<ExchangeResult> {
  const folder = projectPath(command.path)
  if (!folder) return outside
  const input = await readHistory(work.files, work.root, folder)
  if ('reason' in input) return input
  const { history } = input
  const prior = historyFolder(history.thread.id)
  if (!prior) return invalid
  const collision = !(await absent(work, prior))
  const existing = collision ? await readHistory(work.files, work.root, prior) : undefined
  if (existing && 'reason' in existing) return existing
  const source = { incoming: input.documents, existing: existing?.documents }
  const preview = approval(work, command, source, history.thread.title, history.messages.length, collision)
  if (preview) return preview
  if (!command.token || !work.data.backup(command.token, source)) return failed
  return importCopy(work, history)
}

async function importCopy(work: Work, history: Parameters<typeof portableFolder>[0]): Promise<ExchangeResult> {
  const copy = portableFolder(history, true)
  const destination = historyFolder(copy.threadId)
  const chats = childEntry(ROOT_ENTRY, '.minimap', 'chats')
  if (!destination || !work.live() || !(await folderSafe(work.files, work.root, chats, true))) return outside
  const result = await writeFolder(work, destination, copy.documents)
  return result ?? { state: 'done', id: copy.threadId }
}

async function share(
  work: Work,
  command: Extract<ExchangeAction, { id: string }>,
  items: GlobalTemplate[]
): Promise<ExchangeResult> {
  if (items.some((t) => t.id === command.id)) return exists
  const source = await readAgentProfile(work.files, work.root, command.id)
  if ('reason' in source || !source.profile) return invalid
  const { id, name, capabilities, description, body, provider } = source.profile
  const template = { id, name, capabilities, description, body, provider }
  const preview = approval(work, command, template, name, 0, false, body)
  if (preview) return preview
  // Alle Vorlagenänderungen laufen synchron im Desktop. Die Freigabe gilt nur für den gezeigten Text.
  const current = work.data.templates()
  if (!current) return unavailable
  if (current.some((t) => t.id === id)) return exists
  if (!work.data.saveTemplates([...current, template])) return failed
  if (!work.data.templates()?.some((item) => item.id === id)) return failed
  return { state: 'done', id }
}

async function activate(
  work: Work,
  command: Extract<ExchangeAction, { id: string }>,
  items: GlobalTemplate[]
): Promise<ExchangeResult> {
  const template = items.find((t) => t.id === command.id)
  const entry = agentProfileFile(command.id)
  if (!template || !entry) return invalid
  if (!(await absent(work, entry))) return exists
  const preview = approval(work, command, template, template.name, 0, false, template.body)
  if (preview) return preview
  const { id, ...fields } = template
  const saved = await saveInboxProfile(work.files, work.root, {
    kind: 'new',
    id,
    fields: {
      ...fields,
      provider: template.provider,
      activation: 'manual',
      capabilityProfile: 'read-only',
      allowedTargets: ['human:owner'],
      model: 'default',
      effort: 'default'
    }
  })
  return 'reason' in saved ? failed : { state: 'done', id }
}

async function exchange(work: Work, command: ExchangeCommand): Promise<ExchangeResult> {
  if (!work.live()) return unavailable
  if ('threadId' in command) return exportHistory(work, command)
  if (command.kind === 'import') return importHistory(work, command)
  const items = work.data.templates()
  if (!items) return unavailable
  if (command.kind === 'templates') return { state: 'templates', items: items.map(({ id, name }) => ({ id, name })) }
  return command.kind === 'share' ? share(work, command, items) : activate(work, command, items)
}

export async function exchangeInbox(parts: Parts, input: ExchangeCommand): Promise<ExchangeResult> {
  const parsed = v.safeParse(exchangeCommand, input)
  if (!parsed.success) return invalid
  const result = await parts.coordinator.run(parts.context, (root) =>
    exchange({ ...parts, root: root.root }, parsed.output)
  )
  if ('state' in result) return result
  const { reason } = result
  if (reason === 'busy' || reason === 'unauthorized' || reason === 'conflict') return unavailable
  return { reason }
}
