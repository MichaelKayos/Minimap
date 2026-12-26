/**
 * Was das Backlog zeigt und in welcher Folge (remote-control/19, 48): erst die Filter, dann die Sortierung. Hier steht
 * die ganze Regel: Wer die Liste anders ordnen will, ändert nur diese Datei.
 */
import { pullNeedsYou, type RemoteBranch, type RemotePull, type RemotePullList } from '../../../../shared/remote/pulls'

const lanes = ['question', 'running', 'queued', 'review', 'open'] as const
export type Lane = (typeof lanes)[number]

/** `status`: in Gruppen nach Geschehen. Sonst eine Liste nach der letzten Änderung, die jüngste oder die älteste zuerst. */
export const pullSorts = ['status', 'newest', 'oldest'] as const
type PullSort = (typeof pullSorts)[number]

/** Was außer dem Projekt gilt; was fehlt, schränkt nicht ein. */
export interface PullFilter {
  lane?: Lane | undefined
  stage?: NonNullable<RemotePull['stage']> | undefined
  ci?: NonNullable<RemotePull['ci']> | undefined
  sort: PullSort
}
export const noFilter = (): PullFilter => ({ sort: 'status' })

/** Die Farbe eines Status; die übrigen Gruppen haben keine. */
export const laneTone: Partial<Record<Lane, string>> = { question: 'status-needs-you', running: 'status-running' }

export const laneOf = (pull: RemotePull): Lane =>
  pullNeedsYou(pull) ? 'question' : (pull.handover ?? (pull.review ? 'review' : 'open'))

/** Die Pull Requests des Projekts (leer: aller), die der Filter lässt. Wovon keine Änderung bekannt ist, steht am Ende. */
export function pullsIn(
  rows: readonly RemotePull[],
  project: string,
  { lane, stage, ci, sort }: PullFilter = noFilter()
): RemotePull[] {
  const direction = sort === 'oldest' ? -1 : 1
  const age = ({ quietMs }: RemotePull): number => (quietMs === undefined ? Number.MAX_VALUE : quietMs * direction)
  return rows
    .filter(
      (pull) =>
        (!project || pull.project === project) &&
        (!lane || laneOf(pull) === lane) &&
        (!stage || pull.stage === stage) &&
        (!ci || pull.ci === ci)
    )
    .sort((a, b) => age(a) - age(b))
}

/** Die Gruppen, in denen etwas steht, in fester Folge. */
export const pullGroups = (rows: readonly RemotePull[]): { lane: Lane; rows: RemotePull[] }[] =>
  lanes
    .map((lane) => ({ lane, rows: rows.filter((pull) => laneOf(pull) === lane) }))
    .filter((group) => group.rows.length)

/** Wie alt der Abgleich ist. Git ist die Grundlage: Das Alter von GitHub zählt nur, solange noch nichts geholt ist. */
export const syncAge = ({ fetchedMs, fetchFailed, syncedMs }: RemotePullList['projects'][number]): number | undefined =>
  fetchedMs ?? (fetchFailed ? undefined : syncedMs)

/** Die Branches ohne Pull Request dieses Projekts, der jüngste Commit zuerst. */
export function looseBranches(branches: readonly RemoteBranch[], project: string): RemoteBranch[] {
  return branches
    .filter((branch) => !project || branch.project === project)
    .toSorted((a, b) => (a.quietMs ?? 0) - (b.quietMs ?? 0))
}
