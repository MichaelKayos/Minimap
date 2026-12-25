/**
 * Die Akten der Pull Requests (`.minimap/pull-requests/<id>.md`) für die Befehle, gelesen mit dem Parser der App
 * (`src/shared/pull-request-record.ts`). Sie halten fest, was der letzte Abgleich mit GitHub ergab; das Kit öffnet keine
 * Verbindung und zeigt darum immer dessen Datum.
 */
import { childEntry, ROOT_ENTRY } from '../../src/shared/brands'
import {
  parseRecord,
  type RecordBlocker,
  type RecordClaim,
  type RecordContent
} from '../../src/shared/pull-request-record'
import { githubOf } from '../../src/shared/pr-platform'
import { prStages } from '../../src/shared/pull-requests'
import type { Need } from './command'
import type { Problem, ProjectFiles } from './files'
import { folderFiles } from './folder'
import { listLine } from './text'

export const RECORD_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'pull-requests')

/** Die Stufen, wie sie die App auf Deutsch nennt (ein Test vergleicht); der Katalog selbst käme ganz ins Bündel. */
export const STAGE_TITLES: Readonly<Record<Stage, string>> = {
  ideation: 'Idee',
  design: 'Design',
  refinement: 'Refinement',
  'in-development': 'Entwicklung',
  'in-review': 'Review'
}
type Stage = (typeof prStages)[number]

const stateWords = { open: 'offen', closed: 'geschlossen', merged: 'gemergt' } as const
const blockerWords = { pr: 'Pull Request', ticket: 'Ticket', issue: 'Issue', other: 'Sonstiges' } as const

/** Der lebende Stand liegt bei GitHub; er fehlt jeder Antwort mit Pull Requests. */
export const LIVE_GITHUB: Need = {
  what: 'github',
  name: 'Lebender Stand von GitHub',
  why: 'gezeigt ist der letzte Abgleich, den die Akten festhalten'
}

/** Was die App je Person zu einem Pull Request festhält. */
export const PERSONAL_NOTES: Need = {
  what: 'pull-request-notes',
  name: 'Favoriten, Notizen und Freigaben an Pull Requests',
  why: 'sie liegen nicht im Projektordner'
}

/** Ein Pull Request, wie die Befehle ihn ausgeben. */
export interface PullRequestInfo {
  id: string
  title: string
  /** `null` ohne Pull Request bei GitHub; dann gibt es ihn nur im Projekt. */
  number: number | null
  url: string | null
  state: keyof typeof stateWords
  draft: boolean
  stage: Stage | null
  assignees: string[]
  contributors: string[]
  /** Die Labels ohne die Stufe. */
  markers: string[]
  claim: RecordClaim | null
  branch: string | null
  base: string | null
  blockers: RecordBlocker[]
  /** Wann der Stand von GitHub zuletzt in die Akte kam (ISO 8601). */
  syncedAt: string | null
  path: string
  /** Die Pfade der Tickets aus der Beschreibung. */
  tickets: string[]
  description: string
}

/** Der Zeitpunkt in ISO 8601; `null`, wenn der Wert keiner ist. */
function moment(value: unknown): string | null {
  const at = typeof value === 'string' ? Date.parse(value) : Number.NaN
  return Number.isNaN(at) ? null : new Date(at).toISOString()
}

const stateOf = ({ merged, closed }: RecordContent['item']): PullRequestInfo['state'] =>
  merged ? 'merged' : closed ? 'closed' : 'open'

/** Was der Abgleich von GitHub eintrug; ohne Pull Request dort die leeren Werte. */
function githubInfo(item: RecordContent['item']): Pick<PullRequestInfo, 'number' | 'url' | 'draft' | 'markers'> {
  const github = githubOf(item)
  if (!github) return { number: null, url: null, draft: false, markers: [] }
  const { number, url, draft, labels } = github
  return { number, url: url || null, draft, markers: labels.filter((label) => !label.startsWith('stage:')) }
}

function infoOf({ item, meta, blockers, claim }: RecordContent, path: string): PullRequestInfo {
  const { number, url, draft, markers } = githubInfo(item)
  return {
    id: item.id,
    title: item.title,
    number,
    url,
    state: stateOf(item),
    draft,
    stage: item.stage,
    assignees: item.assignees,
    contributors: item.contributors ?? [],
    markers,
    claim,
    branch: item.branch,
    base: item.base,
    blockers,
    syncedAt: moment(meta.github?.['synced_at']),
    path,
    tickets: item.tickets,
    description: item.description
  }
}

const stageRank = ({ stage }: PullRequestInfo): number => (stage ? prStages.indexOf(stage) : prStages.length)

/**
 * Liest jede Akte, nach Stufe und Kennung sortiert. Eine Akte gilt wie in der App nur unter der Kennung, die ihr
 * Dateiname nennt. Anders als die App nimmt das Kit keine mit Fehlern im YAML: Aus dem lesbaren Rest käme eine falsche
 * Antwort, etwa „nicht bei GitHub“. Aus demselben Grund nimmt es keine der Fassung 4: Sie ist mit Azure DevOps gekoppelt
 * (ADR 0058), und das Kit kennt nur GitHub.
 */
export function readPullRequests(files: ProjectFiles): { pullRequests: PullRequestInfo[]; problems: Problem[] } {
  const { found, problems } = folderFiles(files, RECORD_FOLDER, '.md')
  const pullRequests: PullRequestInfo[] = []
  for (const file of found) {
    const record = 'reason' in file ? file : (parseRecord(file.text) ?? { reason: 'invalid' as const })
    if ('reason' in record) problems.push({ file: file.path, reason: record.reason })
    else if (record.faultyYaml) problems.push({ file: file.path, reason: 'invalid-frontmatter' })
    else if (record.meta.schema_version === 4) problems.push({ file: file.path, reason: 'unsupported-version' })
    else if (`${record.item.id}.md` !== file.name) problems.push({ file: file.path, reason: 'id-mismatch' })
    else pullRequests.push(infoOf(record, file.path))
  }
  return { pullRequests: pullRequests.sort((a, b) => stageRank(a) - stageRank(b)), problems }
}

export const stageTitle = (stage: Stage | null): string => (stage ? STAGE_TITLES[stage] : 'ohne Stufe')

/** Der Zustand als Wort, bei einem Entwurf mit diesem. */
export const stateText = ({ state, draft }: PullRequestInfo): string =>
  `${stateWords[state]}${draft && state === 'open' ? ', Entwurf' : ''}`

const minute = (iso: string): string => `${iso.slice(0, 16).replace('T', ' ')} UTC`

/** Der Stand der Akte: das Datum des letzten Abgleichs, sonst warum es keins gibt. */
export const syncText = ({ syncedAt, number }: PullRequestInfo): string =>
  syncedAt
    ? `Abgleich ${minute(syncedAt)}`
    : number === null
      ? 'nur im Projekt, nicht bei GitHub'
      : 'Abgleich ohne Datum'

/** Die Zeitpunkte der Abgleiche, der älteste zuerst. */
const syncTimes = (pullRequests: readonly PullRequestInfo[]): string[] =>
  pullRequests.flatMap((one) => one.syncedAt ?? []).sort()

/** Der jüngste Abgleich aller Akten. */
export function lastSync(pullRequests: readonly PullRequestInfo[]): { syncedAt: string | null; text: string } {
  const syncedAt = syncTimes(pullRequests).at(-1) ?? null
  if (!pullRequests.length)
    return { syncedAt, text: `Keine Akten unter ${RECORD_FOLDER}. Der lebende Stand von GitHub fehlt.` }
  const when = syncedAt ? `vom ${minute(syncedAt)}` : 'ohne Datum'
  return { syncedAt, text: `Letzter Abgleich mit GitHub ${when}. Der lebende Stand von GitHub fehlt.` }
}

/**
 * Der jüngste Abgleich aller Akten und der älteste der offenen. Der Text nennt die Spanne der offenen: Ihre Zahlen je
 * Stufe sind so alt wie die älteste, nicht wie die jüngste.
 */
export function syncSpan(pullRequests: readonly PullRequestInfo[]): {
  syncedAt: string | null
  oldestSyncedAt: string | null
  text: string
} {
  const last = lastSync(pullRequests)
  const times = syncTimes(pullRequests.filter(({ state }) => state === 'open'))
  const [from, to] = [times[0], times.at(-1)]
  if (from === undefined || to === undefined) return { ...last, oldestSyncedAt: null }
  const [first, latest] = [minute(from), minute(to)]
  const when = first === latest ? `am ${first}` : `zwischen ${first} und ${latest}`
  return {
    syncedAt: last.syncedAt,
    oldestSyncedAt: from,
    text: `Offene Akten mit GitHub abgeglichen ${when}. Der lebende Stand von GitHub fehlt.`
  }
}

/** `#12 Titel`, ohne Nummer nur der Titel. */
export const pullRequestName = ({ number, title }: PullRequestInfo): string =>
  number === null ? title : `#${number} ${title}`

/** Der Beginn eines Blockers wie der Abgleich; ohne Uhrzeit oder als freier Text steht er da wie in der Akte. */
function sinceText(since: string): string {
  const at = /^\d{4}-\d{2}-\d{2}T/.test(since) ? moment(since) : null
  return `seit ${at === null ? since : minute(at)}`
}

export const blockerLine = ({ ref, kind, reason, since }: RecordBlocker): string =>
  listLine(ref, blockerWords[kind], reason, since && sinceText(since))

/** Die offenen Pull Requests, die laut Akte auf etwas warten. */
export const blockedPullRequests = (pullRequests: readonly PullRequestInfo[]): PullRequestInfo[] =>
  pullRequests.filter(({ state, blockers }) => state === 'open' && blockers.length > 0)
