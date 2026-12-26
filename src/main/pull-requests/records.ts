/**
 * Schreiben der Akten unter `.minimap/pull-requests/`: eine neue Akte und der Text für die Datei. Gelesen wird sie in
 * `src/shared/pull-request-record.ts`; dort stehen die Fassungen und die Blöcke `github` und `azure_devops`.
 */
import { stringify } from 'yaml'
import { githubOf, prReference, samePullRequest } from '../../shared/pr-platform'
import { commitId, parseRecord, ticketsIn, type AzureBlock, type RecordContent } from '../../shared/pull-request-record'
import type { PrCreate, PullRequest } from '../../shared/pull-requests'

export function newRecord(id: string, input: PrCreate): PullRequest {
  return {
    id,
    title: input.title,
    description: input.description,
    stage: 'ideation',
    assignees: [],
    branch: input.branch,
    base: input.base,
    worktree: null,
    contextId: input.contextId,
    platform: null,
    merged: false,
    closed: false,
    blockers: [],
    tickets: input.tickets,
    favorite: false,
    notes: [],
    approval: null,
    local: true
  }
}

/** Der Datensatz eines Pull Requests; seine Kennung steht als Marke am Ende der Beschreibung (`start-pr`). */
export const recordPath = (description: string): string | undefined => {
  const id = /<!-- minimap-pr: ([\w.-]+) -->/.exec(description)?.[1]
  return id && `.minimap/pull-requests/${id}.md`
}

/** Die Tickets eines Pull Requests von GitHub, in der Reihenfolge ihrer Nummern: aus seinem Datensatz, sonst aus der Beschreibung. */
export async function listedTickets(description: string, read: (path: string) => Promise<string | undefined>) {
  const path = recordPath(description)
  const record = path && parseRecord((await read(path)) ?? '')
  const tickets = record ? record.item.tickets : ticketsIn(description)
  return tickets.toSorted((a, b) => a.localeCompare(b, 'en', { numeric: true }))
}

function withTickets(item: PullRequest) {
  const selected = item.tickets
  if (selected.join('\n') === ticketsIn(item.description).join('\n')) return item.description
  const section = selected.map((t) => '- `' + t + '`').join('\n')
  const heading = '## Tickets\n\n' + section
  if (/^## Tickets\s*$/m.test(item.description))
    return item.description.replace(/^## Tickets\s*$[\s\S]*?(?=^## |(?![\s\S]))/m, () => heading + '\n\n')
  return selected.length ? item.description.trimEnd() + '\n\n' + heading : item.description
}

const stateWord = ({ merged, closed }: PullRequest) => (merged ? 'merged' : closed ? 'closed' : 'open')

function githubFields(item: PullRequest, original?: RecordContent) {
  const gh = githubOf(item)
  return gh
    ? {
        ...original?.meta.github,
        number: gh.number,
        url: gh.url,
        head_sha: gh.head,
        draft: gh.draft,
        author: gh.author,
        labels: gh.labels,
        assignees: item.assignees,
        head_repository: original?.meta.github?.head_repository ?? gh.repository,
        state: stateWord(item)
      }
    : null
}

/** Nur, was zum Wiederfinden nötig ist: keine Namen von Personen und keine Adresse. */
function azureFields(item: PullRequest, original?: RecordContent): AzureBlock | undefined {
  const { platform } = item
  if (platform?.kind !== 'azure-devops') return
  const { repository, number, draft, head } = platform
  const before = original?.meta.azure_devops
  const known = before && samePullRequest(before, platform) ? before.merged_at : undefined
  const merged = item.merged ? (known ?? item.mergedAt ?? new Date().toISOString()) : known
  return {
    repository,
    number,
    state: stateWord(item),
    draft,
    head_sha: commitId.test(head) ? head : null,
    ...(merged !== undefined && { merged_at: merged })
  }
}

/** Nach dem Lösen von Azure DevOps wieder 3; sonst bleibt die gelesene Fassung. */
function versionFor(azure: AzureBlock | undefined, original?: RecordContent) {
  if (azure) return 4
  return original && original.meta.schema_version !== 4 ? original.meta.schema_version : 3
}

export function writeRecord(item: PullRequest, original?: RecordContent) {
  const now = new Date().toISOString()
  const gh = githubOf(item)
  const azure = azureFields(item, original)
  const schema_version = versionFor(azure, original)
  const meta = {
    schema_version,
    created_at: now,
    claim: { status: 'open', since: null },
    collaborators: [],

    worktree: null,
    ...(original && { ...original.meta, schema_version }),
    blocked_by: item.blockers.map(
      (ref) =>
        original?.meta.blocked_by.find((b) => b.ref === ref) ?? {
          ref,
          kind: /^[#!]/.test(ref) ? 'pr' : 'other',
          reason: null,
          since: now
        }
    ),
    id: item.id,
    title: item.title,
    stage: item.stage,
    assignees: gh ? undefined : item.assignees,
    branch: item.branch,
    base: item.base,
    arbeitsstand: item.contextId,
    updated_at: now,
    ...(item.merged && !item.platform ? { local_merged_at: now } : {}),
    github: githubFields(item, original),
    azure_devops: azure
  }
  const linked = item.platform ? ' · ' + prReference(item.platform) : ''
  const label = gh ? ' · [' + prReference(gh) + '](' + gh.url + ')' : linked
  return [
    '---',
    stringify(meta, { lineWidth: 0 }).trimEnd(),
    '---',
    '',
    '# ' + item.title,
    '',
    '`' + item.id + '`' + label + ' · Stufe: ' + (item.stage ?? '–'),
    '',
    withTickets(item).trim(),
    '',
    original?.sections || '## Kommentare',
    ''
  ].join('\n')
}
