import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { relativePath } from '../../shared/workflow/paths'
import { ticketLocation } from '../../shared/workflow/markdown'
import type { PrReason, PullRequest } from '../../shared/pull-requests'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { PrParts } from './index'

type Parts = Pick<PrParts, 'files' | 'git' | 'packageTickets'>
type Request = Pick<PullRequest, 'contextId' | 'branch' | 'tickets'>
const maxBytes = 1024 * 1024

/** Die Kopie bleibt uncommittet. Ein bestehender Eintrag gehört dem Ziel, auch wenn seine
 * Fassung abweicht. Vor dem Autopilot-Start wird die Fassung erneut verglichen. */
async function copyMissing(
  files: EnvironmentFiles,
  source: AbsolutePath,
  target: AbsolutePath,
  path: EntryPath,
  hash: string
) {
  const kind = await files.kind(target, path, { follow: false })
  if (kind === 'file') {
    const current = await files.readText(target, path, { maxBytes })
    return 'version' in current && current.version === hash ? undefined : 'conflict'
  }
  if (typeof kind === 'string' || kind.reason !== 'missing') return 'forbidden'
  const input = await files.readText(source, path, { maxBytes })
  if (!('version' in input) || input.version !== hash) return 'stale'
  return publishTicket(files, source, target, path, input.text, hash)
}

async function publishTicket(
  files: EnvironmentFiles,
  source: AbsolutePath,
  target: AbsolutePath,
  path: EntryPath,
  text: string,
  hash: string
) {
  const parent = relativePath(path.slice(0, path.lastIndexOf('/')))
  if (!parent) return 'invalid'
  const folder = await files.makeFolder(target, parent, { parents: true })
  if (typeof folder !== 'string') return 'unavailable'
  const current = async () => {
    const read = await files.readText(source, path, { maxBytes })
    return 'version' in read && read.version === hash
  }
  const result = await files.createExclusive(target, path, text, current, 'atomic')
  if ('reason' in result) return 'conflict'
  return result.version === hash ? undefined : 'stale'
}

function checkedEntry(path: string, tickets: string[]) {
  const entry = relativePath(path)
  return entry && entry === path && ticketLocation(path) && tickets.includes(path) ? entry : undefined
}
async function selectedTickets(
  parts: Parts,
  source: AbsolutePath,
  target: AbsolutePath,
  pr: Request,
  paths: string[]
): Promise<PrReason | undefined> {
  if (!pr.contextId || !parts.packageTickets) return 'forbidden'
  const allowed = await parts.packageTickets(source, target, pr.contextId)
  if (!allowed) return 'forbidden'
  for (const path of new Set(paths)) {
    const entry = checkedEntry(path, pr.tickets)
    if (!entry) return 'invalid'
    const hash = allowed.get(entry)
    if (!hash) return 'stale'
    const problem = await copyMissing(parts.files, source, target, entry, hash)
    if (problem) return problem
  }
}

/** Nur für das bestätigte Paket. Keine Pfade oder Git-Ziele aus einem Markdown-Datensatz übernehmen. */
export async function copyTickets(
  parts: Parts,
  source: AbsolutePath,
  target: AbsolutePath | undefined,
  pr: Request,
  paths?: string[]
): Promise<PrReason | undefined> {
  if (!paths?.length) return
  if (!target || target === source) return 'forbidden'
  const lease = await parts.git.nativeFolders.claimWriter(source, target, { kind: 'git' })
  if ('reason' in lease) return 'busy'
  try {
    const branch = await parts.git.workflow.currentBranch(target)
    if (!('value' in branch) || branch.value.trim() !== pr.branch) return 'stale'
    return await selectedTickets(parts, source, target, pr, paths)
  } finally {
    lease.value.dispose()
  }
}
