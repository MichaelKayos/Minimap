/**
 * Die Entscheidungen hinter „Projekt einrichten“ (app-rahmen/22, 23), ohne Vue:
 * was der Dialog zeigt, wann „Einrichten“ gesperrt ist und wann der Dialog von
 * selbst aufgeht. `SetupDialog.vue` und `ProjectSetup.vue` stellen nur dar.
 */
import type { SetupPlan, SetupPlanItem, SetupResult, SetupStatus } from '../../shared/setup/model'

type ReadyPlan = Extract<SetupPlan, { kind: 'ready' }>
type FailedResult = Extract<SetupResult, { kind: 'failed' }>
type DoneResult = Extract<SetupResult, { kind: 'done' }>

export const readyPlan = (plan: SetupPlan | undefined): ReadyPlan | undefined => (plan?.kind === 'ready' ? plan : undefined)
export const planProblem = (plan: SetupPlan | undefined): Extract<SetupPlan, { kind: 'invalid' }>['problem'] | undefined =>
  plan?.kind === 'invalid' ? plan.problem : undefined
export const configuredPlan = (plan: SetupPlan | undefined): Extract<SetupPlan, { kind: 'configured' }> | undefined =>
  plan?.kind === 'configured' ? plan : undefined

/** Der Ticket-Ordner steht fest (`.minimap/workflow.json`): Das Feld ist nur lesbar. */
export const isRootLocked = (plan: SetupPlan | undefined): boolean => !!readyPlan(plan)?.rootLocked

/** Eingerichtet ist der Ordner nach „Einrichten“ und wenn er es schon war. */
export const isFinished = (result: SetupResult | undefined): boolean => result?.kind === 'done' || result?.kind === 'configured'
export const failureOf = (result: SetupResult | undefined): FailedResult | undefined => (result?.kind === 'failed' ? result : undefined)
export const doneOf = (result: SetupResult | undefined): DoneResult | undefined => (result?.kind === 'done' ? result : undefined)

/** „Einrichten“ geht nur mit tauglichem, frisch geprüftem Plan und nicht während eines Laufs. */
export function canSubmit(state: { plan: SetupPlan | undefined; checking: boolean; busy: boolean; result: SetupResult | undefined }): boolean {
  return !!readyPlan(state.plan) && !state.checking && !state.busy && !isFinished(state.result)
}

/** Schon eingerichtet: aus dem Plan beim Öffnen oder aus dem Ergebnis; `newer`, wenn eine neuere Minimap-Fassung es tat. */
export function configuredNotice(plan: SetupPlan | undefined, result: SetupResult | undefined): 'newer' | 'configured' | undefined {
  const known = configuredPlan(plan) ?? (result?.kind === 'configured' ? result : undefined)
  if (!known) return undefined
  return known.newer ? 'newer' : 'configured'
}

/** Was der Plan ändert, steht oben; was schon da ist und bleibt, liegt darunter. */
export function groupItems(items: SetupPlanItem[]): { changing: SetupPlanItem[]; unchanged: SetupPlanItem[] } {
  return {
    changing: items.filter(({ action }) => action === 'create' || action === 'section'),
    unchanged: items.filter(({ action }) => action === 'skip' || action === 'done')
  }
}

/** Ordner enden in der Liste mit einem Schrägstrich. */
export const shownPath = (item: SetupPlanItem): string => (item.kind === 'folder' ? `${item.path}/` : item.path)

/** Der Ticket-Ordner geht nur mit, wenn er nicht festliegt; sonst gilt der aus `.minimap/workflow.json`. */
export const runInput = (locked: boolean, root: string): { root?: string } => (locked ? {} : { root })

/** Eine Anfrage, die selbst scheiterte, zeigt der Dialog wie einen gescheiterten Schritt. */
export const requestFailed = (error: unknown): FailedResult => ({
  kind: 'failed',
  path: '',
  reason: 'error',
  message: error instanceof Error ? error.message : String(error),
  created: []
})

/** Die Einrichtungs-Session startet nur nach „Einrichten“ (nicht, wenn es schon eingerichtet war) und mit Haken. */
export const shouldStartSession = (result: SetupResult | undefined, wanted: boolean): result is DoneResult => result?.kind === 'done' && wanted

/** Welcher Text auf „Einrichten“ steht: Der Knopf sagt, dass danach eine Session startet. */
export function submitLabel(busy: boolean, startSession: boolean): 'running' | 'submitAndStart' | 'submit' {
  if (busy) return 'running'
  return startSession ? 'submitAndStart' : 'submit'
}

/** Der Hinweis in der Kopfzeile: nur mit Antwort, solange nicht eingerichtet und nicht ausgeblendet. */
export const showHint = (status: SetupStatus | undefined): boolean => !!status && !status.configured && !status.hintDismissed

/** Der Dialog geht für einen Ordner nur einmal von selbst auf, und nicht, wo der Hinweis aus ist. */
export const shouldOffer = (status: SetupStatus): boolean => !status.configured && !status.hintDismissed && !status.offered

/** Der Hinweis verschwindet sofort, ohne auf den Hauptprozess zu warten. */
export const dismissedStatus = (status: SetupStatus): SetupStatus => ({ ...status, hintDismissed: true })
