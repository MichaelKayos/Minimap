/**
 * Die Entscheidungen hinter „Projekt einrichten“ (setup-onboarding/01, 02), ohne Vue:
 * was der Dialog zeigt, wann „Einrichten“ gesperrt ist und wann der Dialog von
 * selbst aufgeht. `SetupDialog.vue` und `ProjectSetup.vue` stellen nur dar.
 */
import type { AgentProviderId, ProviderCheckState } from '../../../shared/agent-provider'
import { fileReasonText } from '../../../shared/file-problem'
import type { Language, Messages } from '../../../shared/i18n'
import type { SetupPlan, SetupPlanItem, SetupResult, SetupStatus } from '../../../shared/setup/model'
import { isProviderBlocked, providerAvailability } from '../sessions/new-session-form'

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

/** Ordner (auch die des Standard-Skills) enden in der Liste mit einem Schrägstrich. */
export const shownPath = (item: SetupPlanItem): string =>
  item.kind === 'folder' || item.kind === 'skill' ? `${item.path}/` : item.path

/** Was Planen und Einrichten mitbekommen; den Haken für den Standard-Skill nur, wenn er gesetzt ist (setup-onboarding/07). */
interface SetupInput {
  root?: string
  language: Language
  ticketsSkill?: true
}

const withSkill = (input: SetupInput, ticketsSkill: boolean): SetupInput =>
  ticketsSkill ? { ...input, ticketsSkill: true } : input

/**
 * Was Planen und Einrichten mitbekommen: die Sprache der Dateien immer, den Ticket-Ordner nur, wenn er nicht
 * festliegt (sonst gilt der aus `.minimap/workflow.json`).
 */
export const runInput = (locked: boolean, root: string, language: Language, ticketsSkill = false): SetupInput =>
  withSkill(locked ? { language } : { root, language }, ticketsSkill)

/** Was die Prüfung des Plans mitbekommt: die Sprache immer, den Ordner nur, wenn einer gewünscht ist. */
export const planInput = (wanted: string | undefined, language: Language, ticketsSkill = false): SetupInput =>
  withSkill(wanted === undefined ? { language } : { root: wanted, language }, ticketsSkill)

/**
 * Was ein angekommener Plan ändert (infrastructure/27, aus `use-setup-plan.ts`): Nur ein tauglicher
 * bringt seine Liste; den Ordner ins Feld nur, wenn keiner gewünscht war oder er feststeht. Sonst
 * bleibt die Liste des letzten tauglichen Plans stehen.
 */
export function planArrival(plan: SetupPlan, wanted: string | undefined): { items?: SetupPlanItem[]; root?: string } {
  const ready = readyPlan(plan)
  if (!ready) return {}
  return { items: ready.items, ...(wanted === undefined || ready.rootLocked ? { root: ready.root } : {}) }
}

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

/**
 * Startet danach die Einrichtungs-Session? Nur mit Haken und nur, wenn der
 * gewählte Anbieter nicht ausdrücklich gesperrt ist (`isProviderBlocked`);
 * der Knopf sagt dasselbe.
 */
export const setupSessionStarts = (
  wanted: boolean,
  provider: AgentProviderId,
  state: ProviderCheckState | undefined,
  legacyBlock: Parameters<typeof providerAvailability>[2]
): boolean => wanted && !isProviderBlocked(providerAvailability(provider, state, legacyBlock))

/**
 * Der Satz zum Fehler: ein Grund des Datei-Ports (reliability/09) oder der Skill-Ordner
 * (setup-onboarding/07) übersetzt, sonst der Text des Fehlers; ohne Fehler leer.
 */
export function setupFailureText(
  failure: Pick<FailedResult, 'path' | 'reason' | 'fileReason' | 'skill' | 'message'> | undefined,
  texts: {
    dialog: Messages['setup']['dialog']
    file: Messages['failures']['file']
    skill: Messages['workflows']['skillDialog']['reasons']
  }
): string {
  if (!failure) return ''
  const detail = failure.fileReason
    ? fileReasonText(failure.fileReason, texts.file)
    : failure.skill
      ? texts.skill[failure.skill]
      : failure.message
  return texts.dialog.failed(failure.path, failure.reason, detail)
}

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
