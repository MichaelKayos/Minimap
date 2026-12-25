import * as v from 'valibot'
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { ticketLocation } from '../../shared/workflow/markdown'
import { relativePath } from '../../shared/workflow/paths'
import { ticketTarget } from '../../shared/workflow/board-folders'
import { runbookDocument, type RunbookReply, type RunbookStep } from '../../shared/workflow/runbook'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { BoardState } from './board'
import { copyOfTicket } from './worktree-board'

const unavailable = { reason: 'unavailable' } as const
const invalid = { reason: 'invalid' } as const
const changed = { reason: 'changed' } as const
const limit = 1_000_000

/** Auch ein Wechsel zwischen Hauptordner und Worktree macht die Fassung ungültig. */
function bookAt(files: EnvironmentFiles, base: AbsolutePath, folder: EntryPath, entry: EntryPath) {
  const version = (hash?: string) => files.hash.sha256OfText(JSON.stringify([base, entry, hash]))
  async function snapshot() {
    const current = await files.readText(base, entry)
    if ('reason' in current) return current.reason === 'missing' ? { hash: undefined, steps: [] } : unavailable
    try {
      const parsed = v.safeParse(runbookDocument, JSON.parse(current.text))
      return parsed.success ? { steps: parsed.output.steps, hash: current.version } : invalid
    } catch {
      return invalid
    }
  }
  async function read(): Promise<RunbookReply> {
    const before = await snapshot()
    return 'reason' in before ? before : { steps: before.steps, version: version(before.hash) }
  }
  async function save(expected: string, steps: RunbookStep[]): Promise<RunbookReply> {
    const before = await snapshot()
    if ('reason' in before) return before
    const { hash } = before
    if (version(hash) !== expected) return changed
    const doc = { version: 1, steps }
    const text = JSON.stringify(doc, null, 2) + '\n'
    if (!v.is(runbookDocument, doc) || Buffer.byteLength(text) > limit) return invalid
    if (!hash && typeof (await files.makeFolder(base, folder)) === 'object') return unavailable
    const result = await files.update(base, entry, () => text, { expect: hash ? { version: hash } : 'absent' })
    if ('reason' in result) return result.reason === 'changed' || result.reason === 'exists' ? changed : unavailable
    return { steps, version: version(result.version) }
  }
  return { read, save }
}

/** Der Client nennt ausschließlich den Ticketpfad. Die Begleitdatei gehört zur selben Kopie. */
export async function runbookFor(
  files: EnvironmentFiles,
  state: Pick<BoardState, 'worktreesOf'>,
  environment: AbsolutePath,
  root: string,
  path: string
) {
  const refused = {
    read: async () => unavailable,
    save: async (_version: string, _steps: RunbookStep[]) => unavailable
  }
  const ticket = ticketTarget(root, path)
  const location = ticketLocation(path)
  if (!ticket || ticket !== path || !location) return refused
  const base = (await copyOfTicket(state, files, environment, ticket)) ?? environment
  if ((await files.kind(base, ticket)) !== 'file') return refused
  const folder = relativePath(ticket.slice(0, ticket.lastIndexOf('/')) + '/runbooks')
  if (!folder) return refused
  const entry = childEntry(folder, location.number + '.json')
  return entry ? bookAt(files, base, folder, entry) : refused
}
