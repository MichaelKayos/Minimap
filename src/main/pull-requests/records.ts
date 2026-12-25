/**
 * Der Datensatz eines PRs unter `.minimap/pull-requests/<id>.md`. Gekoppelt mit GitHub trägt er den Block `github`, mit
 * Azure DevOps den Block `azure_devops` und Fassung 4 (ADR 0058): Eine ältere Fassung von Minimap, die den Block nicht
 * kennt, meldet ihn dann als ungültig, statt ihn für ungekoppelt zu halten und lokal zu mergen. Aus demselben Grund macht
 * ein ungültiger Block hier den ganzen Datensatz ungültig.
 */
import * as v from 'valibot'
import { parse, stringify } from 'yaml'
import { azureOriginOf, azurePullRequestUrl } from '../../shared/azure-devops/origin'
import { githubOf, prReference, samePullRequest, type PrPlatform } from '../../shared/pr-platform'
import { prStages, type PrCreate, type PullRequest } from '../../shared/pull-requests'

const words = v.array(v.string())
const nullable = v.nullish(v.string(), null)
const commit = /^[0-9a-f]{40,64}$/i
const azureBlock = v.object({
  /** `organisation/projekt/repository`; die Adresse entsteht nur daraus. */
  repository: v.pipe(
    v.string(),
    v.check((name) => azureOriginOf(name) !== undefined)
  ),
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  state: v.picklist(['open', 'closed', 'merged']),
  draft: v.boolean(),
  head_sha: v.nullable(v.pipe(v.string(), v.regex(commit))),
  merged_at: v.exactOptional(v.string())
})
type AzureBlock = v.InferOutput<typeof azureBlock>

const fields = v.looseObject({
  schema_version: v.picklist([2, 3, 4]),
  id: v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,255}$/)),
  title: v.string(),
  stage: v.nullish(v.picklist(prStages), null),
  owner: v.exactOptional(nullable),
  assignees: v.exactOptional(words),
  collaborators: v.optional(words, []),
  branch: nullable,
  base: nullable,
  arbeitsstand: nullable,
  blocked_by: v.optional(v.array(v.looseObject({ ref: v.string() })), []),
  github: v.nullish(
    v.looseObject({
      number: v.pipe(v.number(), v.integer(), v.minValue(1)),
      url: v.string(),
      state: v.string(),
      author: v.optional(v.string(), ''),
      head_sha: nullable,
      head_repository: nullable,
      draft: v.optional(v.boolean(), false),
      labels: v.optional(words, []),
      assignees: v.optional(words, []),
      merged_at: nullable
    }),
    null
  ),
  azure_devops: v.exactOptional(azureBlock),
  local_merged_at: nullable,
  // Zuletzt: So steht es beim Zurückschreiben, wo es stand, bevor das Schema es kannte.
  updated_at: v.fallback(nullable, null)
})
/** Fassung 4 heißt: gekoppelt mit Azure DevOps und nur damit. */
const recordSchema = v.pipe(
  fields,
  v.check(({ schema_version, azure_devops, github }) =>
    schema_version === 4 ? azure_devops !== undefined && github === null : azure_devops === undefined
  )
)
export interface RecordContent {
  item: PullRequest
  meta: v.InferOutput<typeof recordSchema>
  sections: string
  body: string
}

/** Wer den PR anlegte und seine Labels stehen nicht im Datensatz; der Abgleich bringt sie. */
function azurePlatform({ repository, number, draft, head_sha }: AzureBlock): PrPlatform | null {
  const origin = azureOriginOf(repository)
  if (!origin) return null
  const url = azurePullRequestUrl(origin, number)
  return { kind: 'azure-devops', repository, number, url, draft, head: head_sha ?? '', labels: [], author: '' }
}

function platformOf({ github, azure_devops }: RecordContent['meta']): PrPlatform | null {
  if (azure_devops) return azurePlatform(azure_devops)
  return github && githubPlatform(github)
}

function githubPlatform(github: NonNullable<RecordContent['meta']['github']>): PrPlatform {
  const repo = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/\d+\/?$/i.exec(github.url)?.[1]
  return {
    kind: 'github',
    number: github.number,
    url: repo ? github.url : '',
    repository: repo ?? github.head_repository ?? '',
    draft: github.draft,
    head: github.head_sha ?? '',
    labels: github.labels,
    author: github.author
  }
}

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

function assignments(meta: RecordContent['meta']) {
  if (meta.github) return meta.github.assignees
  if (meta.schema_version === 2 && meta.owner) return [meta.owner]
  return meta.assignees ?? []
}

function ticketsIn(body: string) {
  const section = body.match(/^## Tickets\s*$\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? ''
  const paths = section.matchAll(/(?:^|[\s(`])([\w.\-/]+\/issues\/[^\s`/]+\.md)(?=[\s)`]|$)/gm)
  return [...new Set(Array.from(paths, (match) => match[1]!))]
}

/** Nur der lokale Git-Bestand darf einen Pfad liefern. Die Datei enthält ausschließlich den Verweis. */
const stateOf = (meta: RecordContent['meta']) => (meta.azure_devops ?? meta.github)?.state.toLowerCase()
function isMerged(meta: RecordContent['meta']) {
  return Boolean(meta.local_merged_at || meta.github?.merged_at || stateOf(meta) === 'merged')
}
export function parseRecord(source: string): RecordContent | undefined {
  const parts = /^---\n([\s\S]+?)\n---\n([\s\S]*)$/.exec(source.replaceAll('\r\n', '\n'))
  if (!parts) return
  let raw: unknown
  try {
    raw = parse(parts[1]!, { maxAliasCount: 0, logLevel: 'silent' })
  } catch {
    return
  }
  const parsed = v.safeParse(recordSchema, raw)
  if (!parsed.success) return
  const meta = parsed.output
  const content = parts[2]!
    .trim()
    .replace(/^# [^\n]*(?:\n+|$)/, '')
    .replace(/^`[a-zA-Z0-9._-]+` · [^\n]*\n+/, '')
  const split = content.search(/^## (?:Kommentare|Übergaben|Mitarbeit)(?: |$)/m)
  const body = (split < 0 ? content : content.slice(0, split)).trim()
  const sections = split < 0 ? '' : content.slice(split)
  const merged = isMerged(meta)
  const updatedAt = Date.parse(meta.updated_at ?? '')
  const item: PullRequest = {
    id: meta.id,
    title: meta.title,
    stage: meta.stage,
    description: body,
    assignees: assignments(meta),
    contributors: meta.collaborators,
    branch: meta.branch,
    base: meta.base,
    contextId: meta.arbeitsstand,
    platform: platformOf(meta),
    merged,
    closed: merged || stateOf(meta) === 'closed',
    worktree: null,
    local: true,
    blockers: meta.blocked_by.map((b) => b.ref),
    tickets: ticketsIn(body),
    notes: [],
    favorite: false,
    approval: null,
    ...(!Number.isNaN(updatedAt) && { updatedAt })
  }
  return { meta, item, sections, body }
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
    head_sha: commit.test(head) ? head : null,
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
