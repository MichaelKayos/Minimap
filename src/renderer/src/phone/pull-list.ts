/**
 * Welche Pull Requests die Liste zeigt und in welcher Folge (remote-control/12). Hier steht die ganze Regel: Wer die
 * Liste anders ordnen oder filtern will, ändert nur diese Datei.
 */
import type { RemotePull } from '../../../shared/remote/pulls'

export const pullFilters = ['all', 'mine', 'review', 'blocked'] as const
export type PullFilter = (typeof pullFilters)[number]

const matches: Record<PullFilter, (pull: RemotePull) => boolean> = {
  all: () => true,
  mine: (pull) => pull.mine,
  review: (pull) => pull.review,
  blocked: (pull) => pull.blocked
}

/** Die jüngste Änderung zuerst; wovon keine bekannt ist, steht am Ende. `project` leer: alle. */
export function shownPulls(rows: readonly RemotePull[], filter: PullFilter, project: string): RemotePull[] {
  const age = ({ quietMs }: RemotePull): number => quietMs ?? Number.MAX_VALUE
  return rows
    .filter((pull) => matches[filter](pull) && (!project || pull.project === project))
    .sort((a, b) => age(a) - age(b))
}
