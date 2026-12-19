/**
 * Die Ansicht der Wissensquellen einer Session (M15, Ticket 63; Clickdummy Weg 04), ohne DOM: Stände
 * nach Projekt gruppiert, das eigene zuerst, mit Verknüpfung, Versionswahl und Zustand als Wort.
 */
import type { Messages } from '../../../shared/i18n/de'
import {
  earlierSources,
  sourceStatus,
  type SessionSource,
  type SourceCandidate,
  type SourceChoice,
  type SourcesView,
  type SourceStatus
} from '../../../shared/work-contexts/sources'

type Words = Messages['workContextSources']

export interface SourceRow {
  id: string
  title: string
  state: SourceCandidate['state']
  revision: number
  milestones: SourceCandidate['milestones']
  source?: SessionSource
  status?: SourceStatus
}

interface SourceGroup {
  projectId: string
  project: string
  foreign: boolean
  rows: SourceRow[]
}

/** Ein verknüpfter Stand, der nicht mehr zur Wahl steht, behält seine Zeile. */
const asCandidate = (source: SessionSource): SourceCandidate => ({
  id: source.contextId,
  projectId: source.projectId,
  project: source.project,
  foreign: source.foreign,
  title: source.title,
  state: source.state,
  revision: source.current,
  milestones: []
})

/** Die Stände nach Projekt in der Folge des Bestands, verknüpfte mit ihrem Zustand. */
export function sourceGroups(view: SourcesView): SourceGroup[] {
  const known = new Set(view.candidates.map((candidate) => candidate.id))
  const all = [...view.candidates, ...view.sources.filter((source) => !known.has(source.contextId)).map(asCandidate)]
  const groups = new Map<string, SourceGroup>()
  for (const candidate of all) {
    const source = view.sources.find((item) => item.contextId === candidate.id)
    const row: SourceRow = {
      id: candidate.id,
      title: candidate.title,
      state: candidate.state,
      revision: candidate.revision,
      milestones: candidate.milestones,
      ...(source && { source, status: sourceStatus(source, view.uses) })
    }
    const group = groups.get(candidate.projectId) ?? {
      projectId: candidate.projectId,
      project: candidate.project,
      foreign: candidate.foreign,
      rows: []
    }
    group.rows.push(row)
    groups.set(candidate.projectId, group)
  }
  return [...groups.values()]
}

/** Der Zustand einer Quelle als Wort, mit belegter Fassung und neuerer Version. */
export function statusLine(status: SourceStatus, words: Words): string {
  const parts: string[] = []
  const { kind, used, prepared, unclear } = status
  if (kind === 'used' && used) parts.push(words.statuses.used(used))
  else if (kind === 'unclear' && unclear) parts.push(words.statuses.unclear(unclear))
  else if (kind === 'prepared' && prepared) parts.push(words.statuses.prepared(prepared))
  else if (kind === 'linked' || kind === 'released' || kind === 'revoked') parts.push(words.statuses[kind])
  if ((kind === 'prepared' || kind === 'revoked' || kind === 'unclear') && used) parts.push(words.lastUsed(used))
  if (status.newer) parts.push(words.newer)
  return parts.join(' · ')
}

/** Eine Wahl der Versionsliste: `dynamic` oder `fixed:<Fassung>`. */
interface VersionOption {
  value: string
  label: string
}

/** Dynamisch, die heutige und die gewählte Fassung fest, dazu benannte Meilensteine. */
export function versionOptions(row: SourceRow, words: Words): VersionOption[] {
  const named = new Map(row.milestones.map((item) => [item.revision, item.name]))
  const fixed = row.source?.fixed
  const revisions = [...new Set([row.revision, ...(fixed ? [fixed] : []), ...named.keys()])].sort((a, b) => b - a)
  return [
    { value: 'dynamic', label: words.dynamic },
    ...revisions.map((revision) => ({ value: `fixed:${revision}`, label: words.fixed(revision, named.get(revision)) }))
  ]
}

/** Der Wert der Versionsliste für eine verknüpfte Quelle. */
export const versionValue = (source: SessionSource): string =>
  source.mode === 'fixed' && source.fixed ? `fixed:${source.fixed}` : 'dynamic'

/** Die Wahl zu einem Wert der Liste; ein fremder Wert ergibt keine. */
export function choiceOf(value: string): SourceChoice | undefined {
  if (value === 'dynamic') return { mode: 'dynamic' }
  const revision = Number(value.replace(/^fixed:/, ''))
  return value.startsWith('fixed:') && Number.isSafeInteger(revision) && revision > 0
    ? { mode: 'fixed', revision }
    : undefined
}

/** Frühere Wissensquellen der Session: entfernt, aber mit belegter Verwendung. */
export function earlierRows(view: SourcesView, session: string, words: Words): { id: string; label: string }[] {
  return earlierSources(session, view.sources, view.uses).map(({ contextId, revision, outcome }) => ({
    id: contextId,
    label: `${view.candidates.find((candidate) => candidate.id === contextId)?.title ?? words.removed} · ${(outcome === 'sent' ? words.earlierUsed : words.earlierUnclear)(revision)}`
  }))
}
