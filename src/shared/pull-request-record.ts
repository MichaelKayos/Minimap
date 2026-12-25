/**
 * Die Akte eines Pull Requests (`.minimap/pull-requests/<id>.md`) lesen: Schema und Parser, rein aus dem Text. Das
 * Projekt-Kit bündelt dieses Modul (ADR 0055); darum weder Node-Module noch Texte aus `i18n/`. Geschrieben wird die
 * Akte in `src/main/pull-requests/records.ts` und von den Skills mit `scripts/lib/pr-record.mjs`.
 *
 * Gekoppelt mit GitHub trägt sie den Block `github`, mit Azure DevOps den Block `azure_devops` und Fassung 4 (ADR 0058):
 * Eine ältere Fassung von Minimap, die den Block nicht kennt, meldet sie dann als ungültig, statt sie für ungekoppelt zu
 * halten und lokal zu mergen. Aus demselben Grund macht ein ungültiger Block hier die ganze Akte ungültig.
 */
import * as v from 'valibot'
import { azureOriginOf, azurePullRequestUrl } from './azure-devops/origin'
import type { PrPlatform } from './pr-platform'
import { prStages, type PullRequest } from './pull-requests'
import { readYamlHead } from './yaml-head'

const words = v.array(v.string())
const nullable = v.nullish(v.string(), null)
/** Die Kennung eines Commits, wie sie im Block `azure_devops` steht. */
export const commitId = /^[0-9a-f]{40,64}$/i
const azureBlock = v.object({
  /** `organisation/projekt/repository`; die Adresse entsteht nur daraus. */
  repository: v.pipe(
    v.string(),
    v.check((name) => azureOriginOf(name) !== undefined)
  ),
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  state: v.picklist(['open', 'closed', 'merged']),
  draft: v.boolean(),
  head_sha: v.nullable(v.pipe(v.string(), v.regex(commitId))),
  merged_at: v.exactOptional(v.string())
})
/** Der Block `azure_devops` im Kopf; nur, was zum Wiederfinden nötig ist. */
export type AzureBlock = v.InferOutput<typeof azureBlock>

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

const blockerKinds = ['pr', 'ticket', 'issue', 'other'] as const
const blockerSchema = v.object({
  ref: v.string(),
  kind: v.fallback(v.optional(v.picklist(blockerKinds), 'other'), 'other'),
  reason: v.fallback(nullable, null),
  since: v.fallback(nullable, null)
})
/** Ein Blocker der Akte. Was die Datei falsch oder nicht angibt, steht auf der Vorgabe (`other`, `null`). */
export type RecordBlocker = v.InferOutput<typeof blockerSchema>

const claimSchema = v.object({
  status: v.picklist(['open', 'claimed', 'released']),
  since: v.fallback(nullable, null),
  pending_assignees: v.fallback(v.optional(words, []), [])
})
/** Der Anspruch auf den Pull Request; `pending_assignees` wartet noch auf die Zuweisung bei GitHub. */
export type RecordClaim = v.InferOutput<typeof claimSchema>

/** Eine gelesene Akte. `meta` trägt den Kopf samt fremder Felder, damit das Schreiben sie behält. */
export interface RecordContent {
  item: PullRequest
  meta: v.InferOutput<typeof recordSchema>
  sections: string
  body: string
  /** Die Blocker mit Art, Grund und Datum; `item.blockers` nennt nur die Verweise. */
  blockers: RecordBlocker[]
  claim: RecordClaim | null
  /** Das YAML im Kopf hat Fehler oder doppelte Schlüssel, etwa nach einem Konflikt beim Mergen; gelesen ist nur der Rest. */
  faultyYaml: boolean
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

function assignments(meta: RecordContent['meta']) {
  if (meta.github) return meta.github.assignees
  if (meta.schema_version === 2 && meta.owner) return [meta.owner]
  return meta.assignees ?? []
}

/** Die Ticketpfade unter `## Tickets` einer Beschreibung, jeder einmal. */
export function ticketsIn(body: string) {
  const section = body.match(/^## Tickets\s*$\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? ''
  const paths = section.matchAll(/(?:^|[\s(`])([\w.\-/]+\/issues\/[^\s`/]+\.md)(?=[\s)`]|$)/gm)
  return [...new Set(Array.from(paths, (match) => match[1]!))]
}

const stateOf = (meta: RecordContent['meta']) => (meta.azure_devops ?? meta.github)?.state.toLowerCase()

/** Nur der lokale Git-Bestand darf einen Pfad liefern. Die Datei enthält ausschließlich den Verweis. */
function isMerged(meta: RecordContent['meta']) {
  return Boolean(meta.local_merged_at || meta.github?.merged_at || stateOf(meta) === 'merged')
}

/** Der Anspruch aus dem Kopf; fehlt er oder ist sein Status unbekannt: `null`. */
function claimOf(meta: RecordContent['meta']): RecordClaim | null {
  const claim = v.safeParse(claimSchema, meta['claim'])
  return claim.success ? claim.output : null
}

/**
 * Liest eine Akte der Fassung 2, 3 oder 4. Kein Kopf, einer, den `readYamlHead` ablehnt, oder ein Verstoß gegen das Schema:
 * `undefined`. Fehler im YAML übergeht der Leser; dann gilt, was sich lesen ließ, und `faultyYaml` sagt es.
 */
export function parseRecord(source: string): RecordContent | undefined {
  const parts = /^---\n([\s\S]+?)\n---\n([\s\S]*)$/.exec(source.replaceAll('\r\n', '\n'))
  if (!parts) return
  const head = readYamlHead(parts[1]!, { ignore: 'errors' })
  if (!head) return
  const parsed = v.safeParse(recordSchema, head.data)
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
  const blockers = meta.blocked_by.map((blocker) => v.parse(blockerSchema, blocker))
  return { meta, item, sections, body, blockers, claim: claimOf(meta), faultyYaml: head.faulty }
}
