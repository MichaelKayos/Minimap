import * as v from 'valibot'
import { parse, stringify } from 'yaml'
import { prStages, type PrCreate, type PrGithub, type PullRequest } from '../../shared/pull-requests'

const words = v.array(v.string())
const nullable = v.nullish(v.string(), null)
const recordSchema = v.looseObject({
  schema_version: v.picklist([2, 3]),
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
  local_merged_at: nullable
})
export interface RecordContent {
  item: PullRequest
  meta: v.InferOutput<typeof recordSchema>
  sections: string
  body: string
}

function githubOf(github: NonNullable<RecordContent['meta']['github']>): PrGithub {
  const repo = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/\d+\/?$/i.exec(github.url)?.[1]
  return {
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
    github: null,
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
function isMerged(meta: RecordContent['meta']) {
  return Boolean(meta.local_merged_at || meta.github?.merged_at || meta.github?.state.toLowerCase() === 'merged')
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
  const github = meta.github ? githubOf(meta.github) : null
  const merged = isMerged(meta)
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
    github,
    merged,
    closed: merged || meta.github?.state.toLowerCase() === 'closed',
    worktree: null,
    local: true,
    blockers: meta.blocked_by.map((b) => b.ref),
    tickets: ticketsIn(body),
    notes: [],
    favorite: false,
    approval: null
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

function githubFields(item: PullRequest, original?: RecordContent) {
  const gh = item.github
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
        state: item.merged ? 'merged' : item.closed ? 'closed' : 'open'
      }
    : null
}

export function writeRecord(item: PullRequest, original?: RecordContent) {
  const now = new Date().toISOString()
  const gh = item.github
  const meta = {
    schema_version: 3,
    created_at: now,
    claim: { status: 'open', since: null },
    collaborators: [],

    worktree: null,
    ...original?.meta,
    blocked_by: item.blockers.map(
      (ref) =>
        original?.meta.blocked_by.find((b) => b.ref === ref) ?? {
          ref,
          kind: ref.startsWith('#') ? 'pr' : 'other',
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
    ...(item.merged && !gh ? { local_merged_at: now } : {}),
    github: githubFields(item, original)
  }
  const label = gh ? ' · [#' + gh.number + '](' + gh.url + ')' : ''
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
