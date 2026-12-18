/**
 * Was über den Zustand eines Worktrees feststeht, als Liste in fester
 * Reihenfolge (worktree-management/28): Fortschritt, offene Änderungen, Ticket,
 * Abstand zur Basis, Vorbereitung, fremde Sperre. Kopf der Ansicht, Reiter und Kopfzeile einer
 * Session machen daraus ihre Wörter (`worktree-facts.ts` der Oberfläche). Nie
 * „bereit“: Auf Konflikte oder CI prüft niemand. Reine Funktionen; Fälle in
 * `fixtures/git/worktree-step.json`.
 */
import type { TicketProgress } from './worktree-preselect'
import type { WorktreeState, WorktreeView } from './worktrees'

export type StateFact =
  /** Noch nicht gelesen, oder Git sagte nichts Lesbares. */
  | { kind: 'unknown' }
  | { kind: 'missing' }
  | { kind: 'locked-elsewhere' }
  | { kind: 'merged' | 'merged-squash' }
  /** Zusammengeführt, aber der Hauptordner steht nicht auf der Basis (Q39): zwei Angaben. */
  | { kind: 'merged-into'; base: string }
  | { kind: 'main-folder-on'; branch: string | null }
  | { kind: 'clean' | 'dirty' }
  | { kind: 'ahead' | 'behind'; commits: number }
  | { kind: 'ticket'; progress: TicketProgress }
  | { kind: 'unprepared' }

/** Was die Angaben von einem Worktree brauchen. */
export type StateFactsView = Pick<WorktreeView, 'state' | 'behind' | 'lockedByOther' | 'offBase' | 'unprepared'> & {
  base?: string | null
}

/** Zusammengeführt: ohne Ticket und ohne Abstand, die Basis ist dann immer neuer. */
function mergedFacts(squash: boolean, { base, offBase }: StateFactsView): StateFact[] {
  if (offBase && base)
    return [
      { kind: 'merged-into', base },
      { kind: 'main-folder-on', branch: offBase.mainBranch }
    ]
  return [{ kind: squash ? 'merged-squash' : 'merged' }]
}

/** Der Fortschritt; „offene Änderungen“ verdeckt die Commits voraus nicht. */
function progressFacts(state: Extract<WorktreeState, { kind: 'clean' | 'dirty' | 'ahead' }>): StateFact[] {
  if (state.kind === 'clean') return [{ kind: 'clean' }]
  const ahead: StateFact[] = state.commits ? [{ kind: 'ahead', commits: state.commits }] : []
  return state.kind === 'dirty' ? [...ahead, { kind: 'dirty' }] : ahead
}

/** Die Angaben zu einem Worktree; ohne Sicht oder Zustand nur `unknown`, nie leer. */
export function stateFacts(view: StateFactsView | undefined, ticket: TicketProgress | undefined): StateFact[] {
  const state = view?.state
  if (!state) return [{ kind: 'unknown' }]
  const locked: StateFact[] = view.lockedByOther ? [{ kind: 'locked-elsewhere' }] : []
  if (state.kind === 'missing') return [{ kind: 'missing' }, ...locked]
  const rest: StateFact[] = [...(view.unprepared ? [{ kind: 'unprepared' } as const] : []), ...locked]
  if (state.kind === 'merged') return [...mergedFacts(!!state.squash, view), ...rest]
  return [
    ...progressFacts(state),
    ...(ticket ? [{ kind: 'ticket', progress: ticket } as const] : []),
    ...(view.behind ? [{ kind: 'behind', commits: view.behind } as const] : []),
    ...rest
  ]
}
