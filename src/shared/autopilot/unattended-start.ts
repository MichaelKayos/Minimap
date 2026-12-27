/**
 * Der Start eines Tickets ohne Klick (always-on-agents/03, Spec Q6, Q11–Q16,
 * Q24, Q33): was der Start an Einstellungen bekommt, wie er endet und die
 * Entscheidungen, die nichts vom Hauptprozess wissen (Einstieg der Vorlage,
 * aufbewahrte Ausgabe; das Profil steht in `autopilot-profile.ts`). Ausgeführt
 * von `src/main/autopilot/start-ticket.ts`. Reine Funktionen.
 */
import * as v from 'valibot'
import { DEFAULT_PROVIDER_ID, type AgentProviderId } from '../agent-provider'
import { sessionIdSchema, type SessionId } from '../brands'
import { failureSchema, type FailureKind } from '../failure'
import { NEW_WORKTREE_REASONS, type NewWorktreeReason } from '../git/worktree-preparation'
import { maskCredentials } from '../util/credentials'
import { orUndefined } from '../util/lenient'
import type { Effort, SessionModel } from '../new-session'
import type { AutopilotProfile } from './autopilot-profile'
import { isCallRefusal, type CallRefusal } from '../cli-calls/types'
import type { InstanceId } from '../sessions/provider-target'
import type { StartInput } from '../sessions/provider-io'
import { targets } from '../provider-settings'
import { acceptsTemplate } from '../workflow/template-agent'
import { defaultFor, templatesFor, type SessionTemplate, type TemplateEntry } from '../workflow/templates'

/** Die Einstiege der Vorlagen des Autopiloten (always-on-agents/05). */
export type AutopilotEntry = Extract<TemplateEntry, 'auto-ticket' | 'auto-bug-ticket'>

/** Die gewählte Vorlage je Einstieg (Q26); ohne Eintrag gilt die Standardvorlage. */
export type AutopilotTemplates = { [E in AutopilotEntry]?: string | undefined }

/**
 * Was der Start aus der Konfiguration des Autopiloten bekommt (Q15, Q16, Q26).
 * Fehlt ein Wert, gilt „Standard“: kein Schalter für Modell und Effort, das
 * Profil `workspace` seines Wegs (cli-aufrufe Q45, also `auto`). `templates`: die gewählte Vorlage je Einstieg; fehlt sie oder
 * gibt es sie nicht mehr, gilt die Standardvorlage. Die Konfiguration selbst
 * (always-on-agents/04) ergänzt diesen Typ.
 */
export interface AutopilotStartSettings {
  provider?: AgentProviderId | undefined
  /** Die Instanz des Kontos: das Standardkonto des Ordners, gesetzt beim Start, nie aus der Konfiguration (Q3). */
  account?: InstanceId | undefined
  model?: SessionModel | undefined
  effort?: Effort | undefined
  profile?: AutopilotProfile | undefined
  templates?: AutopilotTemplates | undefined
  /**
   * Auch einen vorhandenen Worktree vorbereiten: für „Erneut starten“ nach
   * *Vorbereitung gescheitert* (always-on-agents/04). Sonst bereitet der Start
   * nur einen neuen Worktree vor.
   */
  prepare?: true | undefined
  /**
   * Die eingestellte Auslöserspalte (`AutopilotConfig.trigger`): Ein Ticket
   * dort, das der Start nicht hinausrückte, ist ein Fehlstart (`no-move`, Q76).
   * Ohne prüft der Start das nicht.
   */
  trigger?: string | undefined
}

/**
 * Warum keine Session startete oder der Start nicht gilt. Vor dem Worktree:
 * `ticket-unreadable` (Datei fehlt, nicht lesbar oder kein Ticket des Boards),
 * `wrong-type` (weder `task` noch `bug`, Q2), `no-template` (der Einstieg bietet
 * keine Vorlage), `no-move` (das Ticket bliebe in der Auslöserspalte, Q76),
 * `no-window` (kein Fenster der Umgebung offen, Q10), `worktree-missing` (Git
 * führt den Worktree des Tickets, sein Ordner fehlt; kein zweiter, Q77),
 * `worktree-unavailable` (Git taugt hier nicht oder kein freier Name). Danach:
 * `worktree-failed` (Anlegen scheiterte), `prepare-failed` (*Vorbereitung
 * gescheitert*, auch wenn die Befehle noch nicht zugelassen sind,
 * worktree-management Q34), `ticket-copy-failed` (das Ticket oder die Spec, die
 * der Auftrag nennt, fehlt im Worktree und ließ sich aus dem Hauptordner nicht
 * hineinlegen), `start-failed` (*Start gescheitert*, Q33), `link-failed` (die
 * Session läuft, aber `stage` und `sessions:` ließen sich nicht ins Ticket
 * schreiben; es steht weiter in der Auslöserspalte, Q76).
 */
export const UNATTENDED_START_REASONS = [
  'ticket-unreadable',
  'wrong-type',
  'no-template',
  'no-move',
  'no-window',
  'worktree-missing',
  'worktree-unavailable',
  'worktree-failed',
  'prepare-failed',
  'ticket-copy-failed',
  'start-failed',
  'link-failed'
] as const

export type UnattendedStartReason = (typeof UNATTENDED_START_REASONS)[number]

/**
 * Was ein gescheiterter Start außer seinem Grund weiß; eine Form für den Start,
 * das Gedächtnis des Wächters (`FailedStart`), den Verlauf (`AutopilotRun`) und
 * den Vertrag. `worktree`: der Worktree, wenn es ihn gibt (er bleibt, Q14).
 * `output`: nur echte Ausgabe des gescheiterten Schritts, von Git, den Befehlen
 * der Vorbereitung oder Claude (Q33, Q78); den Grund nennt die Oberfläche als
 * Wort. Geheimnisse darin sind maskiert (`keptOutput`). `worktreeReason`: bei `worktree-failed` der Grund von Git. `failure`:
 * bei `start-failed` die Art des Fehlers (etwa `workspace-trust`: Claude Code
 * verlangt die Bestätigung des Ordners). `launched`: `claude --bg` lief schon;
 * die Session kann trotzdem laufen. `sessionId`: die Session, wenn sie läuft,
 * etwa nach `link-failed`, oder wenn der Wächter sie nach `launched` im
 * Worktree fand. `affected`: was die Ursache betrifft, als eigenes Feld, keine
 * Ausgabe (Q82): bei `setup-approval` die Befehle, die noch nicht zugelassen
 * sind, sonst bei `prepare-failed` und `ticket-copy-failed` die Dateien, die
 * sich nicht kopieren ließen; gekürzt mit `keptAffected`.
 */
export interface StartFailureFacts {
  worktree?: string | undefined
  output?: string | undefined
  affected?: string[] | undefined
  worktreeReason?: NewWorktreeReason | undefined
  failure?: FailureKind | undefined
  launched?: true | undefined
  sessionId?: SessionId | undefined
}

/** Ein gescheiterter Start, nach dem Muster `Refused` der Ports (docs/architecture.md, „Fehler und Ergebnisse“). */
interface StartRefused<R extends string> extends StartFailureFacts {
  reason: R
  /** Die Übernahme gelang vor einem späteren Fehlstart. Nur für den Übergang in afterStart. */
  copyVerified?: true
}

/**
 * Wie ein Start ohne Klick endet. Gelungen: die Session (für die Kennzeichnung
 * „automatisch“, always-on-agents/06) und der Worktree; `stage` und `sessions:`
 * stehen dann in der Kopie des Tickets. Gescheitert: `StartRefused` mit dem
 * Grund, auch wenn die Session läuft (`link-failed`). Unterscheiden mit `'reason' in`.
 */
export type UnattendedStartOutcome = { sessionId: SessionId; worktree: string } | StartRefused<UnattendedStartReason>

/** Nur die gesetzten Felder eines gescheiterten Starts. */
export function failureFacts({
  worktree,
  output,
  affected,
  worktreeReason,
  failure,
  launched,
  sessionId
}: StartFailureFacts): StartFailureFacts {
  return {
    ...(worktree !== undefined && { worktree }),
    ...(output !== undefined && { output }),
    ...(affected !== undefined && { affected }),
    ...(worktreeReason !== undefined && { worktreeReason }),
    ...(failure !== undefined && { failure }),
    ...(launched && { launched }),
    ...(sessionId !== undefined && { sessionId })
  }
}

/** So viele Befehle oder Dateien (`affected`) bewahrt der Start auf, jede mit höchstens `KEPT_AFFECTED_CHARS` Zeichen. */
const KEPT_AFFECTED = 50
const KEPT_AFFECTED_CHARS = 4_096

/** `affected` mit den Grenzen von `keptAffected`, für die gespeicherten Stände und den Vertrag. */
export const affectedSchema = v.pipe(
  v.array(v.pipe(v.string(), v.maxLength(KEPT_AFFECTED_CHARS))),
  v.nonEmpty(),
  v.maxLength(KEPT_AFFECTED)
)

/** Die Felder von `StartFailureFacts`, nachsichtig gelesen (`orUndefined`): für `autopilot.json` und `autopilot-runs.json`, danach durch `readFailureFacts`. Alte Ausgaben stehen dort noch mit Geheimnissen und werden hier maskiert (always-on-agents/29). */
export const storedFailureFacts = {
  worktree: orUndefined(v.string()),
  output: orUndefined(v.pipe(v.string(), v.transform(maskCredentials))),
  affected: orUndefined(affectedSchema),
  worktreeReason: orUndefined(v.picklist(NEW_WORKTREE_REASONS)),
  failure: orUndefined(failureSchema.entries.kind),
  launched: orUndefined(v.literal(true)),
  sessionId: orUndefined(sessionIdSchema)
}

/**
 * Gelesene Felder mit maskierten Befehlen: Nur bei `setup-approval` stehen in `affected` Befehle, sonst Pfade. Die
 * bleiben, wie sie sind; am Pfad des Tickets erkennt der Wächter, dass dessen Kopie fehlt (`needsTicketCopy`).
 */
export function readFailureFacts<T extends StartFailureFacts>(facts: T): T {
  if (facts.failure !== 'setup-approval' || !facts.affected) return facts
  return { ...facts, affected: maskedCommands(facts.affected) }
}

/**
 * Die Ursache eines gescheiterten Starts als Wort (Q78), neben *Vorbereitung
 * gescheitert* oder *Start gescheitert*: der Grund, genauer, wo der Start mehr
 * weiß: `setup-approval` (die Befehle der Vorbereitung sind nicht zugelassen),
 * `workspace-trust` (Claude Code verlangt die Bestätigung des Ordners),
 * `not-found` (`claude --bg` lief, die Session fand sich nicht), `too-large`
 * (der Agenten-Turn lehnte den Prompt als zu groß ab), die Gründe des Startdiensts (cli-aufrufe/08: `flag-unknown`
 * und die übrigen aus `CALL_REFUSALS`). Die Wörter
 * stehen in `autopilot.tickets.causes` der Kataloge; bei `worktree-failed` mit
 * Grund von Git nennt die Oberfläche dessen Wort.
 */
export type StartCause =
  | Exclude<UnattendedStartReason, 'no-window'>
  | 'setup-approval'
  | 'workspace-trust'
  | 'checkout-busy'
  | 'not-found'
  | 'signed-out'
  | 'rate-limited'
  | CallRefusal

export function startCause(
  failed: { reason: Exclude<UnattendedStartReason, 'no-window'> } & StartFailureFacts
): StartCause {
  const { reason, failure, launched } = failed
  if (reason === 'prepare-failed' && failure === 'setup-approval') return 'setup-approval'
  if (reason !== 'start-failed') return reason
  if (failure === 'workspace-trust') return 'workspace-trust'
  if (failure === 'busy') return 'checkout-busy'
  if (failure === 'unclear-start') return 'not-found'
  if (failure === 'signed-out' || failure === 'rate-limited' || isCallRefusal(failure)) return failure
  return launched ? 'not-found' : reason
}

/**
 * Die Instanz, in der ein Start mit diesen Einstellungen läuft: für Claude `account`, das Standardkonto des Ordners, sonst
 * der Anbieter. Ihr Limit hält den Autopiloten an (mehrere-konten/10). `undefined`: Das Standardkonto ist nicht lesbar.
 */
export const startInstance = ({ provider }: AutopilotStartSettings, account: InstanceId | undefined) =>
  provider && provider !== DEFAULT_PROVIDER_ID ? provider : account

/** Der Einstieg der Vorlage nach dem Typ des Tickets (Q25); `undefined` für jeden anderen Typ (Q2). */
export function autopilotEntryOf(type: string): AutopilotEntry | undefined {
  const normalized = type.trim().toLowerCase()
  if (normalized === 'bug') return 'auto-bug-ticket'
  return normalized === 'task' ? 'auto-ticket' : undefined
}

/** Eine Vorlage darf weder den Anbieter noch das für den Autopiloten gewählte Modell still wechseln. */
export function acceptsAutopilotTemplate(
  { agent, provider, model }: SessionTemplate,
  settings: Pick<AutopilotStartSettings, 'model' | 'effort' | 'provider'>
) {
  if (provider && provider !== (settings.provider ?? 'claude')) return false
  if (model && model !== settings.model) return false
  if (!agent) return true
  if (!acceptsTemplate(agent, settings.provider === 'gemini' ? targets.gemini : targets.background)) return false
  return agent.mode !== 'configured' || (agent.model === settings.model && agent.effort === (settings.effort ?? null))
}

/**
 * Die Vorlage für den Start (Q26): die gewählte `wanted`, wenn der Einstieg sie
 * anbietet, sonst die Standardvorlage nach den Regeln jedes Einstiegs
 * (`defaultFor`). `templates`: die Dateien, `builtin` der eingebaute Satz.
 */
export function autopilotTemplate(
  templates: readonly SessionTemplate[],
  entry: AutopilotEntry,
  builtin: readonly SessionTemplate[],
  wanted?: string,
  settings: Pick<AutopilotStartSettings, 'model' | 'effort' | 'provider'> = {}
): SessionTemplate | undefined {
  const chosen =
    wanted === undefined ? undefined : templatesFor(templates, entry, builtin).find(({ id }) => id === wanted)
  const template = chosen ?? defaultFor(templates, entry, builtin)
  return template && acceptsAutopilotTemplate(template, settings) ? template : undefined
}

/** So viel Ausgabe eines gescheiterten Schritts bewahrt der Start auf; das Ende zählt. */
const KEPT_OUTPUT_CHARS = 64_000

/**
 * Das Ende der Ausgabe, höchstens `KEPT_OUTPUT_CHARS` Zeichen, Geheimnisse maskiert (always-on-agents/29). Erst
 * maskiert, dann gekürzt: Ein Schnitt mitten im Geheimnis ließe sonst einen Rest stehen, den kein Muster erkennt.
 */
export function keptOutput(text: string): string {
  return maskCredentials(text).slice(-KEPT_OUTPUT_CHARS)
}

/** So viel rohe Ausgabe bleibt beim Sammeln; der Vorsprung hält den Schnitt weit vor dem Teil, den `keptOutput` behält. */
const GATHERED_CHARS = 4 * KEPT_OUTPUT_CHARS

/**
 * Hängt eine Teilausgabe an, noch unmaskiert: Ein Geheimnis kann über zwei Teile gehen. Nur für den Speicher, vor
 * dem Aufbewahren durch `keptOutput`. Kürzt erst beim Doppelten, damit nicht jeder Teil alles kopiert.
 */
export function gatheredOutput(gathered: string, text: string): string {
  const next = gathered + text
  return next.length > 2 * GATHERED_CHARS ? next.slice(-GATHERED_CHARS) : next
}

/** Der Startauftrag aus Ticket-Namen, Prompt und den Autopilot-Einstellungen. */
export function autopilotStartInput(
  name: string,
  prompt: string,
  { provider: providerId, model, effort }: AutopilotStartSettings
): StartInput {
  return {
    folder: '',
    name,
    prompt,
    ...(providerId && { providerId }),
    ...(model && { model }),
    ...(effort && { effort })
  }
}

/** Befehle mit maskierten Geheimnissen (always-on-agents/29); `***` kann einen kurzen Wert verlängern, die Grenze bleibt. */
export function maskedCommands(list: readonly string[]): string[] {
  return list.map((one) => maskCredentials(one).slice(0, KEPT_AFFECTED_CHARS))
}

/** Die ersten `KEPT_AFFECTED` Befehle oder Dateien, jede gekürzt; `undefined` ohne eine. */
export function keptAffected(list: readonly string[]): string[] | undefined {
  if (list.length === 0) return undefined
  return list.slice(0, KEPT_AFFECTED).map((one) => one.slice(0, KEPT_AFFECTED_CHARS))
}
