/**
 * Konkurrierende Fassungen eines Arbeitsstands vergleichen und entscheiden (M15, Ticket 55;
 * Clickdummy 06 „Änderungen“, D43). Reine Logik ohne Vue: welche Fassungen nebeneinander stehen,
 * welche die eigene ist, ob sich die behaltene seit dem Vergleich geändert hat und welche Änderung
 * eine Entscheidung über den normalen Änderungsweg schickt.
 */
import type { EntryChange, HistoryItem, Provenance } from '../../../shared/work-contexts/entries'
import type { WorkContext, WorkContextRevision } from '../../../shared/work-contexts/model'

export type Conflict = WorkContext['conflicts'][number]

/** Wie entschieden wird: behaltene Fassung, abweichende Fassung oder eine eigene Kombination. */
export type Choice = 'keep' | 'other' | 'combined'

/** Was der Nutzer beim Vergleich vor sich hatte: Revision des Stands und der behaltenen Fassung. */
export interface Seen {
  revision: number
  current: number
}

interface Version {
  side: 'kept' | 'other'
  /** `null`: gelöscht. */
  text: string | null
  provenance: (Provenance & { created: number }) | undefined
  own: boolean
}

interface Comparison {
  id: string
  entryId: string | null
  /** Die Fassung der Basis; `undefined`, solange sie nicht geladen ist. */
  base: string | null | undefined
  /** Eigene zuerst, sonst die behaltene; beide gleich gewichtet. */
  versions: [Version, Version]
}

/** Die Revision der heute behaltenen Fassung. */
export const currentOf = (conflict: Conflict): number => conflict.current ?? conflict.kept

const isOwn = (provenance: Provenance | undefined) => provenance?.origin === 'user' && !provenance.author

function keptText(context: Pick<WorkContext, 'title' | 'entries'>, conflict: Conflict): string | null {
  if (conflict.entryId === null) return context.title
  return context.entries.find(({ id }) => id === conflict.entryId)?.text ?? null
}

function otherText(conflict: Conflict): string | null {
  const { proposal } = conflict
  if (proposal.kind === 'edit') return proposal.text
  return proposal.kind === 'rename' ? proposal.title : null
}

function baseText(conflict: Conflict, base: WorkContextRevision | undefined): string | null | undefined {
  if (!base) return undefined
  if (conflict.entryId === null) return base.title
  return base.entries.find(({ id }) => id === conflict.entryId)?.text ?? null
}

/** Herkunft und Zeitpunkt einer Revision aus der Historie. */
function provenanceAt(history: readonly HistoryItem[], revision: number) {
  const item = history.find((entry) => entry.revision === revision)
  if (!item) return undefined
  const { origin, author, sourceSession, created } = item
  return { origin, created, ...(author && { author }), ...(sourceSession && { sourceSession }) }
}

/** Beide Fassungen mit Basis und Herkunft; die eigene zuerst, wenn genau eine eigene ist. */
export function compare(
  context: Pick<WorkContext, 'title' | 'entries'>,
  conflict: Conflict,
  sources: { history: readonly HistoryItem[]; base: WorkContextRevision | undefined }
): Comparison {
  const keptProvenance = provenanceAt(sources.history, currentOf(conflict))
  const { origin, author, sourceSession, created } = conflict
  const otherProvenance = { origin, created, ...(author && { author }), ...(sourceSession && { sourceSession }) }
  const kept: Version = {
    side: 'kept',
    text: keptText(context, conflict),
    provenance: keptProvenance,
    own: isOwn(keptProvenance)
  }
  const other: Version = { side: 'other', text: otherText(conflict), provenance: otherProvenance, own: isOwn(conflict) }
  return {
    id: conflict.id,
    entryId: conflict.entryId,
    base: baseText(conflict, sources.base),
    versions: other.own && !kept.own ? [other, kept] : [kept, other]
  }
}

/** Ob sich die behaltene Fassung seit dem Vergleich geändert hat: dann neu vergleichen. */
export const changedSince = (conflict: Conflict, seen: Seen | undefined): boolean =>
  seen !== undefined && seen.current !== currentOf(conflict)

/** Der Entwurf beim Kombinieren: beide Texte, beim Titel in einer Zeile. */
export function combinedDraft(comparison: Comparison): string {
  const texts = comparison.versions.map(({ text }) => text).filter((text): text is string => !!text)
  const distinct = [...new Set(texts)]
  return distinct.join(comparison.entryId === null ? ' ' : '\n\n')
}

/** Die Felder einer Änderung, die die Entscheidung über den normalen Weg schickt. */
export interface DecisionChange {
  base: number
  changes: EntryChange[]
  title?: string
  titleBase?: number
  resolve: string[]
}

/** Die gewählte Fassung als gewöhnliche Änderung auf der verglichenen Revision. */
export function decisionChange(conflict: Conflict, choice: Choice, seen: Seen, combined = ''): DecisionChange {
  const decision = { base: seen.revision, changes: [], resolve: [conflict.id] }
  if (choice === 'keep') return decision
  const text = choice === 'combined' ? combined : otherText(conflict)
  if (conflict.entryId === null) return { ...decision, title: text ?? '', titleBase: seen.revision }
  const change: EntryChange =
    text === null
      ? { kind: 'remove', id: conflict.entryId, base: seen.revision }
      : { kind: 'edit', id: conflict.entryId, text, base: seen.revision }
  return { ...decision, changes: [change] }
}
