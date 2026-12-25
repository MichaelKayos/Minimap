/**
 * Die Einstellungen des Autopilots (always-on-agents, Spec Q1, Q3, Q4, Q8,
 * Q10, Q15, Q16, Q26, Q35): Auslöserspalte, Geltungsbereich, Schalter,
 * Gleichzeitigkeit, Vorlage je Einstieg, Modell, Effort und
 * Profil (cli-aufrufe Q45), alles, was der Dialog „Autopilot“ einstellt
 * (always-on-agents/08). Gespeichert lokal je Rechner und Ordner im
 * Benutzerdatenordner, nie in `workflow.json` (Q4, always-on-agents/04);
 * gelesen mit `readAutopilotConfig`. Reine Funktionen.
 */
import * as v from 'valibot'
import { agentProviderIdSchema, type AgentProviderId } from '../agent-provider'
import { MAX_NAME } from '../contract/values'
import { efforts, sessionModelSchema, type Effort, type SessionModel } from '../new-session'
import { asObject } from '../util/as-object'
import { orUndefined } from '../util/lenient'
import type { WorkflowConfig } from '../workflow/model'
import { templateTarget, type SessionTemplate } from '../workflow/templates'
import { autopilotProfileOfMode, autopilotProfiles, type AutopilotProfile } from './autopilot-profile'
import { type AutopilotStartSettings, type AutopilotTemplates } from './unattended-start'

/**
 * Die alte lokale Auswahl (Q3): alle Features des Ordners oder die gewählten
 * Features und die Features der gewählten Epics. Der Wächter richtet sich nicht
 * mehr danach, sondern nach der Markierung `autopilot: true` in der `spec.md`
 * (always-on-agents/20, Q86); eine gespeicherte Auswahl dient nur noch dem
 * Umzug ins Repo (Q109, `selection-offer.ts`). „Alle“ gilt als keine Auswahl.
 */
export type AutopilotScope = { kind: 'all' } | { kind: 'picked'; features: string[]; epics: string[] }

/** Liegt das Feature im Geltungsbereich, direkt oder über sein Epic? Eingestellte prüft der Aufrufer. */
export function isFeaturePicked(scope: AutopilotScope, feature: { id: string; epic: string }): boolean {
  if (scope.kind === 'all') return true
  return scope.features.includes(feature.id) || (!!feature.epic && scope.epics.includes(feature.epic))
}

export interface AutopilotConfig {
  /** Die ID der Auslöserspalte, wie eingestellt; welche gilt, sagt `triggerColumn`. */
  trigger: string
  scope: AutopilotScope
  /** Der Schalter (Q10): bleibt gespeichert; beim nächsten Öffnen macht der Wächter weiter. */
  on: boolean
  /** Wie viele Sessions mit Status *läuft* der Autopilot zugleich hält (Q8): 1 bis `MAX_CONCURRENCY`. */
  cleanupMerged?: boolean | undefined
  reviewLimit?: number | undefined
  /** Nach so vielen Minuten stoppt der Wächter einen Lauf auf *läuft* (laufgrenzen/05); ohne Wert `DEFAULT_TIME_LIMIT`. */
  timeLimit?: number | undefined
  concurrency: number
  /** Ohne Wert nur vor jedem Abholen (Q89). */
  fetchMinutes?: number | undefined
  /** Die gewählte Vorlage je Einstieg (Q26). */
  templates: AutopilotTemplates
  /** Ohne Wert der Standardanbieter (`DEFAULT_PROVIDER_ID`). */
  provider?: AgentProviderId | undefined
  /** Ohne Wert „Standard“ (Q16). */
  model?: SessionModel | undefined
  effort?: Effort | undefined
  /** Das Profil seines Wegs `claude.autopilot` (cli-aufrufe Q45); ohne Wert `workspace` (`auto`). Nie `full`. */
  profile?: AutopilotProfile | undefined
}

/** Höchstens so viele Sessions zugleich (Q8). */
export const MAX_CONCURRENCY = 4
export const DEFAULT_FETCH_MINUTES = 5
export const fetchMinutesSchema = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(35791))

/** Die Zeitgrenze eines Laufs in Minuten: ab Werk an, änderbar, nicht abschaltbar (laufgrenzen/05). */
export const DEFAULT_TIME_LIMIT = 120
export const timeLimitSchema = v.pipe(v.number(), v.integer(), v.minValue(10), v.maxValue(24 * 60))

/** Ab Werk: aus, eine Session zur Zeit, aus „Bereit“, alle Features, Standardvorlagen (Q1, Q3, Q8). */
export const DEFAULT_AUTOPILOT: AutopilotConfig = {
  trigger: 'ready',
  scope: { kind: 'all' },
  on: false,
  concurrency: 1,
  templates: {}
}

/** So viele Features oder Epics wählt der Geltungsbereich höchstens. */
const MAX_PICKED = 10_000

/** Eine ID (Spalte, Feature, Epic, Vorlage), gespeichert und im Vertrag gleich begrenzt. */
export const nameSchema = v.pipe(v.string(), v.maxLength(MAX_NAME))

const names = v.pipe(v.array(nameSchema), v.maxLength(MAX_PICKED))

/** Der Geltungsbereich, gespeichert und im Vertrag. */
export const scopeSchema = v.variant('kind', [
  v.object({ kind: v.literal('all') }),
  v.object({ kind: v.literal('picked'), features: names, epics: names })
])

/**
 * Die gespeicherte Konfiguration, nachsichtig: Ein ungültiges Feld gilt als
 * nicht gesetzt (Q4). Mit denselben Grenzen wie der Vertrag: Ein zu langer
 * Wert fällt auf die Vorgabe zurück, statt die Antwort an den Dialog scheitern zu lassen.
 */
export const reviewLimitSchema = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const DEFAULT_REVIEW_LIMIT = 5
const storedConfig = v.object({
  fetchMinutes: orUndefined(fetchMinutesSchema),
  trigger: orUndefined(nameSchema),
  scope: orUndefined(scopeSchema),
  on: orUndefined(v.boolean()),
  cleanupMerged: orUndefined(v.boolean()),
  reviewLimit: orUndefined(reviewLimitSchema),
  timeLimit: orUndefined(timeLimitSchema),
  concurrency: orUndefined(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_CONCURRENCY))),
  templates: orUndefined(
    v.object({ 'auto-ticket': orUndefined(nameSchema), 'auto-bug-ticket': orUndefined(nameSchema) })
  ),
  provider: orUndefined(agentProviderIdSchema),
  model: orUndefined(sessionModelSchema),
  effort: orUndefined(v.picklist(efforts)),
  profile: orUndefined(v.picklist(autopilotProfiles)),
  /** Vor cli-aufrufe Q45 das Wort der CLI; gelesen als Profil (`autopilotProfileOfMode`), geschrieben nie mehr. */
  permissionMode: v.optional(v.unknown())
})

/** Nur die gewählten Vorlagen, ohne leere Felder. */
function templatesOf(stored: v.InferOutput<typeof storedConfig>['templates']): AutopilotConfig['templates'] {
  const ticket = stored?.['auto-ticket']
  const bug = stored?.['auto-bug-ticket']
  return {
    ...(ticket !== undefined && { 'auto-ticket': ticket }),
    ...(bug !== undefined && { 'auto-bug-ticket': bug })
  }
}

/**
 * Liest die gespeicherte Konfiguration eines Ordners. Jedes ungültige oder
 * fehlende Feld fällt auf seine Vorgabe zurück, die übrigen gelten (Q4).
 */
export function readAutopilotConfig(stored: unknown): AutopilotConfig {
  const parsed = v.safeParse(storedConfig, asObject(stored))
  if (!parsed.success) return DEFAULT_AUTOPILOT
  const { trigger, scope, on, concurrency, templates, provider, model, effort } = parsed.output
  const profile = parsed.output.profile ?? autopilotProfileOfMode(parsed.output.permissionMode)
  return {
    ...(parsed.output.fetchMinutes && { fetchMinutes: parsed.output.fetchMinutes }),
    trigger: trigger ?? DEFAULT_AUTOPILOT.trigger,
    scope: scope ?? DEFAULT_AUTOPILOT.scope,
    on: on ?? DEFAULT_AUTOPILOT.on,
    ...(parsed.output.cleanupMerged !== undefined && { cleanupMerged: parsed.output.cleanupMerged }),
    ...(parsed.output.reviewLimit !== undefined && { reviewLimit: parsed.output.reviewLimit }),
    ...(parsed.output.timeLimit && { timeLimit: parsed.output.timeLimit }),
    concurrency: concurrency ?? DEFAULT_AUTOPILOT.concurrency,
    templates: templatesOf(templates),
    ...(provider && { provider }),
    ...(model && { model }),
    ...(effort && { effort }),
    ...(profile && { profile })
  }
}

/** Was der Start ohne Klick aus der Konfiguration bekommt (always-on-agents/03). */
export function startSettingsOf(config: AutopilotConfig): AutopilotStartSettings {
  const { provider, model, effort, profile, templates, trigger } = config
  return {
    templates,
    trigger,
    ...(provider && { provider }),
    ...(model && { model }),
    ...(effort && { effort }),
    ...(profile && { profile })
  }
}

/** Die Spalte, auf die der Rückfall zuletzt schaut: die ID von „Bereit“ in der Vorgabe. */
const READY = 'ready'

const indexOf = (config: Pick<WorkflowConfig, 'columns'>, id: string): number =>
  config.columns.findIndex((column) => column.id === id)

/**
 * Taugt die Spalte als Auslöserspalte (Q35)? Nur links der Zielspalte
 * (`sessionTarget`), nie die geschlossene und keine Spalte von `needs-triage`
 * oder `needs-info`. Ohne Zielspalte keine: Ein abgeholtes Ticket verließe die
 * Auslöserspalte nie, und der Wächter startete es nach jeder Session neu (Q24).
 */
export function isTriggerColumn(column: string, config: WorkflowConfig): boolean {
  const target = config.sessionTarget ? indexOf(config, config.sessionTarget) : -1
  const at = indexOf(config, column)
  if (target < 0 || at < 0 || at >= target) return false
  const { mapping } = config
  return ![mapping.resolved, mapping['needs-triage'], mapping['needs-info']].includes(column)
}

/**
 * Die Auslöserspalte, die gilt (Q35): `set` die eingestellte; `fallback`, wenn
 * sie nicht taugt, die Spalte von `ready-for-agent`, sonst „Bereit“ (`ready`);
 * `none`, wenn es keine Zielspalte gibt (`no-target`) oder auch der Rückfall
 * nicht taugt (`no-fallback`). Dann holt der Wächter nichts.
 */
export type TriggerColumn =
  | { kind: 'set'; column: string }
  | { kind: 'fallback'; column: string }
  | { kind: 'none'; reason: NoTriggerReason }

/** Warum keine Auslöserspalte gilt (`TriggerColumn`), für Schemas. */
export const NO_TRIGGER_REASONS = ['no-target', 'no-fallback'] as const

type NoTriggerReason = (typeof NO_TRIGGER_REASONS)[number]

export function triggerColumn(wanted: string, config: WorkflowConfig): TriggerColumn {
  if (!config.sessionTarget || indexOf(config, config.sessionTarget) < 0) return { kind: 'none', reason: 'no-target' }
  if (isTriggerColumn(wanted, config)) return { kind: 'set', column: wanted }
  const fallback = [config.mapping['ready-for-agent'], READY].find((column) => isTriggerColumn(column, config))
  return fallback === undefined ? { kind: 'none', reason: 'no-fallback' } : { kind: 'fallback', column: fallback }
}

/**
 * Warum eine Vorlage für den Autopiloten nicht taugt (`targetRefusal`): Ihr
 * Ziel lässt das Ticket in der Auslöserspalte stehen (`stays`: leer oder die
 * Auslöserspalte selbst) oder schiebt es nach links (`before`).
 */
export type TargetRefusal = 'stays' | 'before'

/**
 * Taugt die Vorlage für den Autopiloten (Q76)? Ihr Ziel (`templateTarget`)
 * muss rechts der Auslöserspalte liegen; sonst bliebe das Ticket nach dem
 * Start dort stehen und würde nach dem Ende der Session wieder abgeholt (Q24).
 * `undefined`: Sie taugt, oder es gilt keine Auslöserspalte (dann holt der
 * Wächter ohnehin nichts). Der Dialog übernimmt keine Vorlage, die das ablehnt;
 * der Start ohne Klick scheitert daran (`no-move`).
 */
export function targetRefusal(
  template: Pick<SessionTemplate, 'target'>,
  trigger: TriggerColumn,
  config: Pick<WorkflowConfig, 'columns' | 'sessionTarget'>
): TargetRefusal | undefined {
  if (trigger.kind === 'none') return undefined
  const target = templateTarget(template, config)
  if (target === '' || target === trigger.column) return 'stays'
  return indexOf(config, target) > indexOf(config, trigger.column) ? undefined : 'before'
}
