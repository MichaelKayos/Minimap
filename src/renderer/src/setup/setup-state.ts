/**
 * Die Entscheidungen hinter „Projekt einrichten“ (setup-onboarding/01, 02), ohne Vue:
 * was der Dialog zeigt, wann „Einrichten“ gesperrt ist und wann der Dialog von
 * selbst aufgeht. `SetupDialog.vue` und `ProjectSetup.vue` stellen nur dar.
 */
import type { Language } from '../../../shared/i18n'
import type { SetupPlan, SetupPlanItem, SetupResult, SetupStatus } from '../../../shared/setup/model'

type ReadyPlan = Extract<SetupPlan, { kind: 'ready' }>
type FailedResult = Extract<SetupResult, { kind: 'failed' }>
type DoneResult = Extract<SetupResult, { kind: 'done' }>

const readyPlan = (plan: SetupPlan | undefined): ReadyPlan | undefined => (plan?.kind === 'ready' ? plan : undefined)
export const planProblem = (
  plan: SetupPlan | undefined
): Extract<SetupPlan, { kind: 'invalid' }>['problem'] | undefined =>
  plan?.kind === 'invalid' ? plan.problem : undefined
export const configuredPlan = (plan: SetupPlan | undefined): Extract<SetupPlan, { kind: 'configured' }> | undefined =>
  plan?.kind === 'configured' ? plan : undefined

/** Der Ticket-Ordner steht fest (`.minimap/workflow.json`): Das Feld ist nur lesbar. */
export const isRootLocked = (plan: SetupPlan | undefined): boolean => !!readyPlan(plan)?.rootLocked

/** Eingerichtet ist der Ordner nach „Einrichten“ und wenn er es schon war. */
export const isFinished = (result: SetupResult | undefined): boolean =>
  result?.kind === 'done' || result?.kind === 'configured'
export const failureOf = (result: SetupResult | undefined): FailedResult | undefined =>
  result?.kind === 'failed' ? result : undefined

/** „Einrichten“ geht nur mit tauglichem, frisch geprüftem Plan und nicht während eines Laufs. */
export function canSubmit(state: {
  plan: SetupPlan | undefined
  checking: boolean
  busy: boolean
  result: SetupResult | undefined
}): boolean {
  return !!readyPlan(state.plan) && !state.checking && !state.busy && !isFinished(state.result)
}

/** Schon eingerichtet: aus dem Plan beim Öffnen oder aus dem Ergebnis; `newer`, wenn eine neuere Minimap-Fassung es tat. */
export function configuredNotice(
  plan: SetupPlan | undefined,
  result: SetupResult | undefined
): 'newer' | 'configured' | undefined {
  const known = configuredPlan(plan) ?? (result?.kind === 'configured' ? result : undefined)
  if (!known) return undefined
  return known.newer ? 'newer' : 'configured'
}

/** Ordner enden in der Liste mit einem Schrägstrich. */
export const shownPath = (item: SetupPlanItem): string => (item.kind === 'folder' ? `${item.path}/` : item.path)

/**
 * Was Planen und Einrichten mitbekommen: die Sprache der Dateien immer, den Ticket-Ordner nur, wenn er nicht
 * festliegt (sonst gilt der aus `.minimap/workflow.json`).
 */
export const runInput = (locked: boolean, root: string, language: Language): { root?: string; language: Language } =>
  locked ? { language } : { root, language }

/** Was die Prüfung des Plans mitbekommt: die Sprache immer, den Ordner nur, wenn einer gewünscht ist. */
export const planInput = (wanted: string | undefined, language: Language): { root?: string; language: Language } =>
  wanted === undefined ? { language } : { root: wanted, language }

/** Welcher Ordner neu geplant wird, wenn sich die Sprache ändert: keiner, wo er feststeht oder noch leer ist. */
export const rootToPlan = (locked: boolean, root: string): string | undefined => (locked || !root ? undefined : root)

/** Eine andere Sprache gilt nur, solange nicht eingerichtet wird. */
export const canChooseLanguage = (next: Language, current: Language, busy: boolean): boolean =>
  next !== current && !busy

/** Was unter dem Feld für den Ticket-Ordner steht: das Problem, dass er feststeht, oder der Hinweis. */
export const rootNote = (problem: boolean, locked: boolean): 'problem' | 'locked' | 'hint' =>
  problem ? 'problem' : locked ? 'locked' : 'hint'

/** Nach einem Fehler: ob schon etwas angelegt ist, wovon die Liste folgt. */
export const createdNote = (failure: Pick<FailedResult, 'created'> | undefined): 'createdBefore' | 'nothingCreated' =>
  failure?.created.length ? 'createdBefore' : 'nothingCreated'

/** Danach bleibt nur „Schließen“: nach dem Einrichten, und wenn schon alles eingerichtet war. */
export const closeOnly = (finished: boolean, configured: unknown): boolean => finished || !!configured

/** Eine Anfrage, die selbst scheiterte, zeigt der Dialog wie einen gescheiterten Schritt. */
export const requestFailed = (error: unknown): FailedResult => ({
  kind: 'failed',
  path: '',
  reason: 'error',
  message: error instanceof Error ? error.message : String(error),
  created: []
})

/** Die Einrichtungs-Session startet nur nach „Einrichten“ (nicht, wenn es schon eingerichtet war) und mit Haken. */
export const shouldStartSession = (result: SetupResult | undefined, wanted: boolean): result is DoneResult =>
  result?.kind === 'done' && wanted

/** Welcher Text auf „Einrichten“ steht: Der Knopf sagt, dass danach eine Session startet. */
export function submitLabel(busy: boolean, startSession: boolean): 'running' | 'submitAndStart' | 'submit' {
  if (busy) return 'running'
  return startSession ? 'submitAndStart' : 'submit'
}

/** Der Hinweis in der Titelzeile: nur mit Antwort, solange nicht eingerichtet und nicht ausgeblendet. */
export const showHint = (status: SetupStatus | undefined): boolean =>
  !!status && !status.configured && !status.hintDismissed

/** Der Dialog geht für einen Ordner nur einmal von selbst auf, und nicht, wo der Hinweis aus ist. */
export const shouldOffer = (status: SetupStatus): boolean =>
  !status.configured && !status.hintDismissed && !status.offered

/** Der Hinweis verschwindet sofort, ohne auf den Hauptprozess zu warten. */
export const dismissedStatus = (status: SetupStatus): SetupStatus => ({ ...status, hintDismissed: true })
