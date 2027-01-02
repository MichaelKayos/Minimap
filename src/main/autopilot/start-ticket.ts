/**
 * Der Start eines Tickets ohne Klick (always-on-agents/03, Spec Q6, Q11–Q16,
 * Q24, Q33): zuerst der Worktree des Tickets (ein vorhandener, sonst ein neuer
 * mit Basis im aktuellen `HEAD` des Hauptordners), dann die Vorbereitung eines
 * neuen, dann `claude --bg` mit der Vorlage des Einstiegs `auto-ticket` oder
 * `auto-bug-ticket`, zuletzt `stage` und `sessions:` in der Kopie des Tickets
 * im Worktree, nie im Hauptordner. Fehlt die Kopie im Worktree (nicht
 * committet und nicht mitkopiert, oder ein vorhandener Worktree ohne sie),
 * kommt die Fassung des Hauptordners vor dem Start hinein (`intoWorktree`);
 * sonst stünde das Ticket nach dem Start weiter in der Auslöserspalte und
 * würde nach dem Ende der Session wieder abgeholt (Q24). Nutzt die Bausteine
 * des Starts aus dem Dialog (`terminalStarts.start`, `worktrees.create`,
 * `worktrees.prepare`) und ändert sie nicht. Keine Hooks, keine Änderung der Claude-Konfiguration.
 * Nie eine Ausnahme für das, was scheitern kann: Ein Fehler ist ein Grund aus
 * `UnattendedStartReason`, der Worktree bleibt (Q14).
 */
import { autopilotProfile } from '../../shared/autopilot/autopilot-profile'
import { targetRefusal, triggerColumn } from '../../shared/autopilot/config'
import { ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import {
  autopilotEntryOf,
  autopilotStartInput,
  autopilotTemplate,
  gatheredOutput,
  keptAffected,
  type AutopilotStartSettings,
  type UnattendedStartReason,
  type UnattendedStartOutcome
} from '../../shared/autopilot/unattended-start'
import { promptForWorktree } from '../../shared/git/worktree-agent'
import { launchFailure, preparationFailure } from './start-failures'
import { gitFolder } from '../../shared/git/worktrees'
import type { Language } from '../../shared/i18n'
import type { WorktreeForm } from '../../shared/new-session'
import { pathPlatformFor, sameFolder } from '../../shared/path-containment'
import { canStartSession, columnOf, inTriage, sessionMove } from '../../shared/workflow/board'
import { adoptsConfigPrompts, builtinTemplates } from '../../shared/workflow/builtin-templates'
import { endNote, filledPrompt, type HandedPlace, type StartPrompts } from './start-prompt'
import { featureOf, intoWorktree, neededFiles, startingTicket, sameRevision, type SelectedTicket } from './start-files'
import type { Ticket, WorkflowConfig } from '../../shared/workflow/model'
import { relativePath } from '../../shared/workflow/paths'
import { sessionName } from '../../shared/workflow/prompt'
import {
  mergeTemplates,
  templateTarget,
  type SessionTemplate,
  type TemplateLists
} from '../../shared/workflow/templates'
import { ticketTarget } from '../../shared/workflow/board-folders'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Disposable } from '../ports/disposable'
import type { Connection } from '../ports/connection'
import { lendWriter, terminalStarts, type NewSessionDependencies, type StartInput } from '../sessions'
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import { linkStarted } from './link-started'
import { withTicketSessions, type BoardWrite } from '../workflow'

import { ticketTurn, type TicketTurns } from '../sessions'
/** Was der Start ohne Klick braucht. Kommt aus dem Zusammenbau (app/compose.ts). */
export interface UnattendedStartDependencies extends NewSessionDependencies, TicketTurns {
  /** Verknüpfungen auch beim erneuten Start und nach der Vorbereitung prüfen. */
  ticketAvailable?: (root: AbsolutePath, ticket: Ticket, verify?: () => Promise<boolean>) => Promise<boolean>
  /** Der Dienst der Prompttexte für Bausteine der Vorlage (cli-aufrufe/23); fehlt er: die Vorgaben der Sprache. */
  prompts?: StartPrompts | undefined
  /** Dieselbe Schreibreservierung wie im nativen Chat, vor der Vorbereitung und bis zur Verknüpfung. */
  claimAutomationFolder?: (root: AbsolutePath, cwd: AbsolutePath) => Promise<Disposable | undefined>
  /** Dazu, was ein Start ohne Dialog vom Worktree des Tickets wissen muss. */
  worktrees: NewSessionDependencies['worktrees'] & {
    /** Basis (aktueller `HEAD` des Hauptordners) und `<kurz>` für einen neuen Worktree, wie für den Dialog. */
    form(
      environmentPath: string,
      subject: { ticket?: string | undefined; feature?: string | undefined }
    ): Promise<WorktreeForm>
    /**
     * Der Worktree, der dem Ticket schon gehört (Q12, Q24), aus einem frischen
     * `git worktree list`; `worktree-missing`, wenn Git ihn führt, sein Ordner aber fehlt;
     * `worktrees-unreadable`, wenn Git nicht antwortet oder einen Worktree verschweigt, `git-unavailable`, wenn es hier
     * für Worktrees nicht taugt (Q84).
     */
    ticketWorktree(
      environmentPath: string,
      ticket: string
    ): Promise<string | { reason: 'worktree-missing' | 'worktrees-unreadable' | 'git-unavailable' } | undefined>
  }
  /** Die Konfiguration des Boards der Umgebung (aus `.minimap/workflow.json` oder lokal). */
  workflowConfigOf(environmentPath: AbsolutePath): Promise<WorkflowConfig>
  /** Die Session-Vorlagen der Umgebung und die lokalen. */
  templatesOf(environmentPath: AbsolutePath): Promise<TemplateLists>
  /** Der Zustand des Boards, für das Schreiben ins Ticket (`writeTicket`). */
  board: BoardWrite['state']
  withoutWindow?: boolean
  language(): Language
  /**
   * Ein Fenster der Umgebung: Ihm ist die neue Session reserviert, bis es sie
   * anhängt (`beginStart`, wie bei jedem Start). Ohne Fenster startet nichts:
   * Der Autopilot lebt nur, solange eines offen ist (Q10).
   */
  ownerOf(environmentPath: AbsolutePath): Connection | undefined
  /** Blendet die Claude-Konfiguration für diesen Startordner `auto` aus (Q15)? */
  autoModeHidden(startFolder: string, account?: string): Promise<boolean>
}

/** Nur der Wächter kennt die ausgewählte Revision und kann die Warteschlange erneut prüfen. */
export interface TicketStartSettings extends AutopilotStartSettings {
  pullRequest?: import('../../shared/autopilot/pull-request').PrBinding
  selection?: { hash: string; eligible(): Promise<boolean> }
  verifyCopy?: boolean
  /** Ein übergebener Pull Request (remote-control/24): Sein Worktree steht schon, die Commits gehören in seinen Branch. */
  place?: HandedPlace
}

/** Ein gescheiterter Start. */
type StartFailure = Extract<UnattendedStartOutcome, { reason: string }>

/** Ein Grund vor dem Worktree, ohne Ausgabe: Die Oberfläche nennt ihn als Wort (Q78). */
const early = (reason: Exclude<UnattendedStartReason, 'no-window'>): StartFailure => ({ reason })

/**
 * Was vor dem Worktree feststehen muss: Ticket, Vorlage, Auftrag, Zielspalte
 * und das Fenster. `needed`: aus dem Hauptordner zu ergänzende Dateien.
 */
interface StartPlan extends SelectedTicket {
  entry: EntryPath
  /** Das Ticket mit den Verknüpfungen, die der Rechner sich jetzt dazu merkt. */
  now: () => Ticket
  needed: EntryPath[]
  config: WorkflowConfig
  owner: Connection
  input: StartInput
  stage: string | undefined
}

async function selectedTicket(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  existing: string | undefined,
  settings: TicketStartSettings
) {
  // Nach gescheiterter Übernahme ist die HEAD-Fassung noch keine eigene Bearbeitung (Q24).
  const found = await startingTicket(files, environmentPath, settings.verifyCopy ? undefined : existing, entry)
  if (!found) return early('ticket-unreadable')
  if (settings.verifyCopy && existing) {
    const target = await files.readText(gitFolder(existing), entry)
    if (!('reason' in target) && target.version !== found.ticket.hash) return copyFailed(existing, entry)
  }
  if (settings.selection && settings.selection.hash !== found.ticket.hash) return denied()
  return found
}

/**
 * Prüft vor dem Worktree, was den Start verhindern würde, und baut Auftrag und
 * Zielspalte wie ein Start am Ticket ohne Dialog (`startTicketSession` in der
 * Oberfläche): Vorlage des Einstiegs, Prompt gefüllt und mit dem Absatz für den
 * Agenten (worktree-management/07), Zielspalte nach `sessionMove`.
 */
async function planStart(
  deps: UnattendedStartDependencies,
  environmentPath: AbsolutePath,
  ticketPath: string,
  existing: string | undefined,
  settings: TicketStartSettings
): Promise<StartPlan | StartFailure> {
  const config = await deps.workflowConfigOf(environmentPath)
  const entry = ticketTarget(config.root, ticketPath)
  if (!entry) return early('ticket-unreadable')
  const found = await selectedTicket(deps.files, environmentPath, entry, existing, settings)
  if ('reason' in found) return found
  const { base } = found
  const now = () => withTicketSessions(found.ticket, deps.board.sessions?.of(environmentPath) ?? [])
  const ticket = now()
  const language = deps.language()
  const template = await templateOf(deps, environmentPath, { config, ticket, language }, settings)
  if (typeof template === 'string') return early(template)
  const owner = deps.ownerOf(environmentPath)
  if (!owner) return { reason: 'no-window' }
  const feature = await featureOf(deps.files, base, config, ticket)

  const stage = sessionMove(ticket, config, templateTarget(template, config))
  if (staysInTrigger({ ticket, template, stage, config }, settings.trigger)) return early('no-move')
  const filled = filledPrompt(deps, template.prompt, { kind: 'ticket', ticket, feature }, config, language)
  const prompt = promptForWorktree(filled + '\n\n' + endNote(language, settings.place, deps.withoutWindow), {
    inWorktree: true,
    ticket: entry,
    language
  })
  // Eine während der Vorbereitung gelöschte eigene Fassung nicht aus dem Hauptordner ersetzen.
  const needed = neededFiles(base === environmentPath, entry, feature)
  return {
    entry,
    ...{ ...found, ticket, now },
    needed,
    config,
    owner,
    input: autopilotStartInput(sessionName(ticket), prompt, settings),
    stage
  }
}

/**
 * Bliebe das Ticket nach dem Start in der Auslöserspalte (Q76)? Ziel der
 * Vorlage leer oder nicht rechts davon (`targetRefusal`), oder es rückt aus
 * einem anderen Grund nicht (`stage` fehlt). Dann startet nichts: Nach dem Ende
 * der Session würde der Wächter es wieder abholen. Steht es woanders, etwa
 * hängengeblieben in „Bauen“, darf es bleiben. Ohne Auslöserspalte in den
 * Einstellungen (ein Start nicht aus dem Wächter) prüft er nichts.
 */
function staysInTrigger(
  {
    ticket,
    template,
    stage,
    config
  }: { ticket: Ticket; template: SessionTemplate; stage: string | undefined; config: WorkflowConfig },
  wanted: string | undefined
): boolean {
  if (wanted === undefined) return false
  const trigger = triggerColumn(wanted, config)
  if (trigger.kind === 'none' || columnOf(ticket, config) !== trigger.column) return false
  return stage === undefined || targetRefusal(template, trigger, config) !== undefined
}

/**
 * Die Vorlage für das Ticket: Einstieg nach seinem Typ (`wrong-type` für einen
 * anderen als `task` und `bug`), dann die gewählte oder die Standardvorlage aus
 * den Dateien und dem eingebauten Satz, wie die Oberfläche sie anbietet.
 */
async function templateOf(
  deps: Pick<UnattendedStartDependencies, 'templatesOf'>,
  environmentPath: AbsolutePath,
  { config, ticket, language }: { config: WorkflowConfig; ticket: Ticket; language: Language },
  settings: TicketStartSettings
): Promise<SessionTemplate | 'wrong-type' | 'no-template'> {
  const entry = autopilotEntryOf(ticket.type)
  if (!entry) return 'wrong-type'
  const lists = await deps.templatesOf(environmentPath)
  const files = mergeTemplates(lists.repo, lists.local)
  const builtin = builtinTemplates(language, config, adoptsConfigPrompts(files))
  return autopilotTemplate(files, entry, builtin, settings.templates?.[entry], settings) ?? 'no-template'
}

/**
 * Ein neuer Worktree für das Ticket, angelegt wie aus dem Dialog
 * (worktree-management/04, 06): Basis ist der aktuelle `HEAD` des Hauptordners.
 */
async function newWorktree(
  { worktrees }: Pick<UnattendedStartDependencies, 'worktrees'>,
  environmentPath: AbsolutePath,
  { entry, ticket }: Pick<StartPlan, 'entry' | 'ticket'>,
  permitted: (folder: string) => boolean,
  prHead?: string
): Promise<{ path: string } | StartFailure> {
  const form = await worktrees.form(environmentPath, { ticket: entry, feature: ticket.feature })
  if (form.unavailable || !form.names || form.base === undefined) return early('worktree-unavailable')
  if (!permitted(form.names.path)) return denied()
  const created = await worktrees.create(
    environmentPath,
    {
      kind: 'new',
      base: prHead ?? form.base,
      ticket: entry,
      feature: ticket.feature,
      short: form.short
    },
    undefined,
    'autopilot'
  )
  return worktreeResult(created)
}

function worktreeResult(
  created: Awaited<ReturnType<UnattendedStartDependencies['worktrees']['create']>>
): { path: string } | StartFailure {
  // Den Grund von Git nennt die Oberfläche als Wort (Q78); eine Ausgabe gibt es nicht. Halb angelegt
  // (`incomplete`, worktree-management/17) hat kein eigenes Wort: Der Lauf scheitert ohne Grund von Git.
  if ('reason' in created)
    return created.reason === 'incomplete'
      ? { reason: 'worktree-failed' }
      : { reason: 'worktree-failed', worktreeReason: created.reason }
  if (created.ticket?.copied === false) return copyFailed(created.path, created.ticket.path)
  return { path: created.path }
}

/**
 * Bereitet den Worktree vor. Die Befehle laufen nur, wenn der Nutzer sie für
 * den Ordner schon zugelassen hat (Q34); sonst ist das eine gescheiterte
 * Vorbereitung. Für einen neuen Worktree und für „Erneut starten“ nach
 * *Vorbereitung gescheitert* (`prepare` in den Einstellungen, always-on-agents/04).
 */
async function prepared(
  { worktrees }: Pick<UnattendedStartDependencies, 'worktrees'>,
  environmentPath: AbsolutePath,
  path: string,
  permitted: (folder: string) => boolean
): Promise<{ path: string } | StartFailure> {
  const folder = gitFolder(path)
  let captured = ''
  const result = await worktrees.prepare(
    environmentPath,
    folder,
    await worktrees.agentWorktreeOf(environmentPath, folder),
    {
      permitted,
      phase: () => {},
      output: (text) => {
        captured = gatheredOutput(captured, text)
      }
    }
  )
  return result.ok ? { path } : preparationFailure(path, captured, result)
}

/** Ob die Claude-Konfiguration `auto` ausblendet; lässt sie sich nicht lesen, gilt sie als nicht ausblendend. */
async function autoHidden(deps: Pick<UnattendedStartDependencies, 'autoModeHidden'>, folder: string, account?: string) {
  try {
    return await deps.autoModeHidden(folder, account)
  } catch {
    return false
  }
}

async function findWorktree(
  deps: UnattendedStartDependencies,
  root: AbsolutePath,
  ticketPath: string,
  settings: TicketStartSettings
) {
  if (deps.terminalAllowed && !deps.terminalAllowed(root, root, settings.model, settings.provider)) return denied()
  if (settings.place) return { existing: settings.place.worktree }
  const relative = relativePath(ticketPath)
  const found = relative === undefined ? undefined : await deps.worktrees.ticketWorktree(root, relative)
  // Fehlt sein Ordner oder ist Git nicht lesbar, keinen zweiten Worktree anlegen (Q12, Q77, Q84).
  if (typeof found === 'object')
    return early(found.reason === 'git-unavailable' ? 'worktree-unavailable' : found.reason)
  return { existing: found }
}

async function checkedPlan(
  deps: UnattendedStartDependencies,
  environmentPath: AbsolutePath,
  ticketPath: string,
  existing: string | undefined,
  settings: TicketStartSettings
): Promise<StartFailure | { plan: StartPlan; permitted: (folder: string) => boolean }> {
  if (!(await allowsSelection(existing, settings))) return denied()
  const plan = await planStart(deps, environmentPath, ticketPath, existing, settings)
  if ('reason' in plan) return plan
  if ((await deps.ticketAvailable?.(environmentPath, plan.ticket)) === false)
    return { reason: 'start-failed', failure: 'busy' }
  const permitted = (folder: string) =>
    !sameFolder(environmentPath, folder, pathPlatformFor(deps.platform.id)) &&
    !plan.owner.isClosed() &&
    deps.ownerOf(environmentPath)?.id === plan.owner.id &&
    (deps.terminalAllowed?.(environmentPath, folder, settings.model, settings.provider) ?? true)
  const { assignments } = deps.board
  if (assignments && !(await assignments.capture(environmentPath, plan.base, plan.ticket, plan.config))) return denied()

  return { plan, permitted }
}

async function allowsSelection(existing: string | undefined, settings: TicketStartSettings) {
  return !settings.pullRequest || (existing === undefined && (await settings.selection?.eligible()))
}

/**
 * Startet das Ticket `ticketPath` (relativ zur Umgebung) ohne Klick, mit
 * Modell, Effort, Berechtigungsmodus und Vorlage aus `settings`. Gibt die
 * Session zurück, damit der Wächter sie als „automatisch“ kennzeichnen kann
 * (always-on-agents/06), oder einen Grund mit der Ausgabe des gescheiterten
 * Schritts (Q33).
 */
export async function startTicketUnattended(
  deps: UnattendedStartDependencies,
  environmentPath: AbsolutePath,
  ticketPath: string,
  settings: TicketStartSettings = {}
): Promise<UnattendedStartOutcome> {
  const found = await findWorktree(deps, environmentPath, ticketPath, settings)
  if ('reason' in found) return found
  const { existing } = found
  const checked = await checkedPlan(deps, environmentPath, ticketPath, existing, settings)
  if ('reason' in checked) return checked
  const { plan, permitted } = checked
  const place =
    existing === undefined
      ? await newWorktree(deps, environmentPath, plan, permitted, settings.pullRequest?.head)
      : { path: existing }
  if ('reason' in place) return place
  return launchInWorktree(deps, environmentPath, plan, settings, {
    path: place.path,
    prepare: existing === undefined || !!settings.prepare,
    permitted
  })
}

function denied(worktree?: string): StartFailure {
  return { reason: 'start-failed', failure: 'invalid-input', ...(worktree && { worktree }) }
}

async function ownerOfPlace(deps: UnattendedStartDependencies, environmentPath: AbsolutePath, path: string) {
  if (!deps.claimAutomationFolder) return
  const lease = await deps.claimAutomationFolder(environmentPath, gitFolder(path))
  return lease ? lendWriter(lease) : null
}

/** Die gemeinsame Sperre muss stehen, bevor die Vorbereitung oder ein Kopiervorgang beginnt. */
async function launchInWorktree(
  deps: UnattendedStartDependencies,
  environmentPath: AbsolutePath,
  plan: StartPlan,
  settings: TicketStartSettings,
  place: { path: string; prepare: boolean; permitted: (folder: string) => boolean }
): Promise<UnattendedStartOutcome> {
  const { path, permitted } = place
  if (!permitted(path)) return denied()
  const owner = await ownerOfPlace(deps, environmentPath, path)
  if (owner === null) return { reason: 'start-failed', failure: 'busy', worktree: path }
  try {
    return await launchClaimed(deps, environmentPath, plan, settings, { ...place, owner })
  } finally {
    owner?.dispose()
  }
}

/** Unter der Sperre: Vorbereitung, dann der Start; vor jedem Schritt erneut geprüft, ob der Ordner noch erlaubt ist. */
async function launchClaimed(
  deps: UnattendedStartDependencies,
  environmentPath: AbsolutePath,
  plan: StartPlan,
  settings: TicketStartSettings,
  place: {
    path: string
    prepare: boolean
    permitted: (folder: string) => boolean
    owner: ReturnType<typeof lendWriter> | undefined
  }
): Promise<UnattendedStartOutcome> {
  const { path, permitted, owner } = place
  if (!permitted(path)) return denied(path)
  if (place.prepare) {
    const preparedPlace = await prepared(deps, environmentPath, path, permitted)
    if ('reason' in preparedPlace) return preparedPlace
  }
  if (!permitted(path)) return denied(path)
  const launchParts = owner ? { ...deps, reserveManual: owner.take } : deps
  return launchSession(launchParts, environmentPath, plan, settings, place)
}

function copyFailed(worktree: string, entry: string): StartFailure {
  return { reason: 'ticket-copy-failed', worktree, affected: keptAffected([entry]) }
}

/** Auch „Erneut starten“ und direkte Starts beachten offene Blocker im Hauptordner (Q50). */
async function eligible(
  deps: UnattendedStartDependencies,
  environmentPath: AbsolutePath,
  plan: StartPlan,
  settings: TicketStartSettings
) {
  if (settings.selection) return settings.selection.eligible()
  const { ticket, config } = plan
  // Die Übergabe ist die Freigabe, und der Autopilot baut die Tickets in ihrer Reihenfolge.
  if (settings.place) return ticket.status !== 'ready-for-human'
  if (inTriage(ticket) || ticket.status === 'ready-for-human') return false
  if (!ticket.blockedBy.length) return canStartSession(ticket, [], [])
  const snapshot = await deps.board.readWorkflow(deps.files, environmentPath, config.root)
  return !snapshot.problem && canStartSession(ticket, snapshot.tickets, [])
}

async function launchSession(
  deps: UnattendedStartDependencies,
  environmentPath: AbsolutePath,
  plan: StartPlan,
  settings: TicketStartSettings,
  place: { path: string; permitted: (folder: string) => boolean }
): Promise<UnattendedStartOutcome> {
  const folder = gitFolder(place.path)
  if ((await deps.files.kind(folder, ROOT_ENTRY)) !== 'folder')
    return { reason: 'worktree-missing', worktree: place.path }
  const missing = await intoWorktree(deps.files, environmentPath, folder, plan.needed)
  const affected = keptAffected(missing)
  if (affected) return { reason: 'ticket-copy-failed', worktree: place.path, affected }
  // Lief `claude --bg` schon, sucht die App nur noch die Session: Sie kann trotzdem laufen.
  const progress = { launched: false, verified: false }
  let refusal: StartFailure | undefined
  async function verify() {
    if (!(await sameRevision(deps.files, plan, environmentPath, folder))) {
      if (plan.base === environmentPath) refusal = copyFailed(place.path, plan.entry)
      return false
    }
    progress.verified = true
    return true
  }
  async function canLaunch() {
    if (deps.canLaunch && !(await deps.canLaunch())) return false
    const allowed = await eligible(deps, environmentPath, plan, settings)
    const available = await (deps.ticketAvailable?.(environmentPath, plan.now(), verify) ?? verify())
    return allowed && available && progress.verified && place.permitted(place.path)
  }
  if (settings.provider && settings.provider !== DEFAULT_PROVIDER_ID) {
    const turn = await ticketTurn(deps, folder, plan.entry, plan.input, canLaunch, environmentPath)
    if ('failure' in turn) return { reason: 'start-failed', failure: turn.failure, worktree: place.path }
    return linkStarted(deps, environmentPath, plan, turn.sessionId, place.path)
  }
  // Das Profil des Autopiloten über seinen Weg (Q45); `auto` fällt weg, wenn Claude es ausblendet.
  const unattended = { autoHidden: await autoHidden(deps, place.path, settings.account) }
  const started = await terminalStarts.start(
    { ...deps, canLaunch, starter: { starter: 'autopilot', starterRef: plan.entry } },
    environmentPath,
    { ...plan.input, profile: autopilotProfile(settings.profile), account: settings.account, unattended },
    plan.owner,
    (phase) => {
      if (phase === 'discovering') progress.launched = true
    },
    undefined,
    { kind: 'existing', path: place.path }
  )
  if (!started.ok) return refusal ?? launchFailure(place.path, started.failure, progress, settings.verifyCopy)
  return linkStarted(deps, environmentPath, plan, started.sessionId, place.path)
}
