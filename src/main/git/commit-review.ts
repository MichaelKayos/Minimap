import { createHash } from 'node:crypto'
import { MAX_MESSAGE_CHARS } from '../../shared/git/action-args'
import type { GitAction } from '../../shared/git/git-actions'
import type { WorkingState, CommitReview } from '../../shared/git/working-changes'
import type { PathPlatform } from '../../shared/path-containment'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'
import { actionResources } from './action-resources'
import { pathRulesFor } from './path-rules'

const digest = (value: string) => createHash('sha256').update(value).digest('hex')

/** Die Oberfläche braucht keine absoluten Pfade und Gerätekennungen. */
export function commitLocation({ checkout, repository }: { checkout: string; repository: string }): string {
  return digest(JSON.stringify([checkout, repository]))
}

/** Aus genau derselben Porcelain-v2-Zeile wie die angezeigte Änderung. Das Format folgt
 * stagedArgs in publish-status.ts (volle IDs, --no-renames, -z). Bei jeder Abweichung
 * verweigert der gemeinsame Commit-Port die Referenzänderung. */
function recordChange(rows: Map<string, string>, line: string, from?: string) {
  const fields = line.split(' ')
  const [, xy, , before, after, , oldId, newId] = fields
  const code = xy?.[0]
  if (!code || code === '.' || !oldId || !newId) return
  const path = fields.slice(from === undefined ? 8 : 9).join(' ')
  if (from !== undefined) {
    const zero = '0'.repeat(oldId.length)
    if (code === 'R') rows.set(from, ':' + before + ' 000000 ' + oldId + ' ' + zero + ' D')
    rows.set(path, ':000000 ' + after + ' ' + zero + ' ' + newId + ' A')
  } else {
    rows.set(path, ':' + before + ' ' + after + ' ' + oldId + ' ' + newId + ' ' + code)
  }
}

export function stagedStamp(status: string) {
  const records = status.split('\0')
  const rows = new Map<string, string>()
  for (let i = 0; i < records.length; i++) {
    const line = records[i]!
    if (line.startsWith('1 ')) recordChange(rows, line)
    if (line.startsWith('2 ')) recordChange(rows, line, records[++i])
  }
  const entries = [...rows].sort(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
  return digest(entries.map(([path, meta]) => meta + '\0' + path + '\0').join(''))
}

export async function commitReviewOf(
  top: string,
  files: GitFiles,
  platform: PathPlatform,
  state: WorkingState,
  status: string
): Promise<CommitReview | undefined> {
  const { head, branch } = state
  if (!branch || status.includes('\ufffd') || state.changes.some((file) => file.change === 'conflict')) return
  const stamp = stagedStamp(status)
  const resource = await actionResources(files, pathRulesFor(platform), platform).resolve(top)
  if (typeof resource === 'string') return
  return { head: head ?? '(initial)', branch, stamp, location: commitLocation(resource) }
}

/** Kein erneutes Lesen des Index als Freigabe. Der Port vergleicht den bestätigten
 * Baum, prüft Hooks und Signaturpflicht und schreibt den Branch bedingt fort. */
export async function commitReviewed(
  cli: GitCli,
  repo: string,
  action: Extract<GitAction, { kind: 'commit' }>,
  current: () => boolean,
  validate: () => Promise<boolean>
) {
  const { review, message } = action
  if (!review || !message.trim() || message.length > MAX_MESSAGE_CHARS || message.includes('\0'))
    return { reason: 'refused' } as const
  const result = await cli.workflowCommit(repo, message, review, async () => (await validate()) && current())
  if (!('reason' in result)) return result
  if (result.reason !== 'refused') return { reason: 'uncertain' } as const
  return current() ? result : ({ reason: 'cancelled' } as const)
}
