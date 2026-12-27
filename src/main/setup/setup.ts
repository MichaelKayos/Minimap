/**
 * Die Einrichtung eines Ordners (setup-onboarding/01): planen und ausführen. Ohne
 * Electron: Benutzerdatenordner, App-Version, Sprache und das Anlegen der
 * Startvorlagen (session-templates/04) gibt der Aufrufer mit.
 *
 * Geschrieben wird nur, was fehlt (`wx`), und nur, was nach dem Auflösen von
 * Verweisen im Ordner liegt. Das Ausführen plant selbst neu, statt der Liste
 * der Oberfläche zu trauen. Erst zum Schluss entsteht `.minimap/setup.json`;
 * schlägt vorher ein Schritt fehl, gibt es keine, und ein neuer Lauf setzt fort.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { basename } from 'node:path'
import type { Language } from '../../shared/i18n'
import {
  SETUP_PATH,
  SETUP_VERSION,
  setupTemplateIds,
  type SetupPlan,
  type SetupFailure,
  type SetupResult,
  type SetupRootProblem,
  type SetupTemplateId
} from '../../shared/setup/model'
import type { EnvironmentFiles, FileReason } from '../ports/environment-files'
import { firstFeatureFiles, planItems, resolveTemplates, wantedRoot } from '../../shared/setup/decisions'
import { userTemplateFile } from '../../shared/setup/templates'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { normalizeConfig } from '../../shared/workflow/config'
import { relativePath } from '../../shared/workflow/paths'
import { REPO_CONFIG_PATH, type WorkflowConfig } from '../../shared/workflow/model'
import {
  CONTENT_PATHS,
  planContent,
  setupRecord,
  setupRecordText,
  type ContentStep,
  type Probe,
  type ResolvedTemplate
} from '../../shared/setup/plan'
import { setupHash, stripBom } from '../../shared/text-shape'
import { workflowDefaults, readRepoConfig, writeRepoConfig, checkRoot, checkReference } from '../workflow'
import { ticketsSkillItems, writeTicketsSkill, type TicketsSkillChoice } from './tickets-skill'

/**
 * Das Anlegen der Startvorlagen für Sessions (session-templates/04). `plan`
 * sagt ohne zu schreiben, welche Vorlagen entstehen und welche schon da sind;
 * `seed` legt die fehlenden an und überschreibt nie.
 */
export interface SessionTemplateSeeder {
  plan(
    environmentPath: AbsolutePath,
    config: WorkflowConfig
  ): Promise<Array<{ path: string; action: 'create' | 'skip' }>>
  /** `filesExist`: Danach gibt es Vorlagen-Dateien; dann gehören die Prompts nicht in `workflow.json`. */
  seed(
    environmentPath: AbsolutePath,
    config: WorkflowConfig
  ): Promise<
    | { kind: 'done'; created: string[]; filesExist: boolean }
    | { kind: 'failed'; path: string; fileReason: FileReason; created: string[]; filesExist: boolean }
  >
}

export interface SetupContext extends TicketsSkillChoice {
  /** Der volle Pfad einer Benutzervorlage (`setup-templates/<name>` im Benutzerdatenordner, `AppFiles.file`). */
  userTemplatePath: (name: string) => AbsolutePath
  appVersion: string
  language: Language
  /** Fehlt, solange es session-templates/04 nicht gibt: Dann entstehen keine Startvorlagen. */
  sessionTemplates?: SessionTemplateSeeder | undefined
  /** Die wirksamen Prompttexte in `language` für Bausteine der Vorlagen (cli-aufrufe/23); fehlt: die Vorgaben. */
  texts?: PromptTextOf | undefined
}

/** Größer ist keine Vorlage, die ein Mensch pflegt. */
const USER_TEMPLATE_BYTES = 1_000_000

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Ein Schritt scheitert aus einem Grund, den die Oberfläche selbst in Worte fasst. */
class StepFailure extends Error {
  readonly reason: Exclude<SetupFailure, 'error'>
  constructor(reason: Exclude<SetupFailure, 'error'>) {
    super(reason)
    this.reason = reason
  }
}

/** Ein Schritt scheitert aus einem Grund des Datei-Ports, den die Oberfläche übersetzt (reliability/09). */
class FileFailure extends Error {
  readonly fileReason: FileReason
  constructor(fileReason: FileReason) {
    super(fileReason)
    this.fileReason = fileReason
  }
}

/** Ob der Ordner eingerichtet ist: Es gibt `.minimap/setup.json` (auch eine, die nicht taugt). */
export async function setupState(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath
): Promise<{ configured: false } | { configured: true; newer: boolean }> {
  if (!(await exists(files, environmentPath, SETUP_PATH))) return { configured: false }
  const read = await files.readText(environmentPath, SETUP_PATH)
  let version: unknown
  try {
    version = 'reason' in read ? undefined : (JSON.parse(stripBom(read.text)) as { version?: unknown }).version
  } catch {
    version = undefined
  }
  return { configured: true, newer: typeof version === 'number' && version > SETUP_VERSION }
}

/** Eine Benutzervorlage: erst `<id>.<sprache>.md`, dann `<id>.md`. */
async function userTemplate(
  files: EnvironmentFiles,
  pathOf: SetupContext['userTemplatePath'],
  id: SetupTemplateId,
  language: Language
): Promise<string | undefined> {
  for (const name of [userTemplateFile(id, language), userTemplateFile(id)]) {
    // Im Benutzerdatenordner (ein voller Pfad der App), nicht in der Umgebung: Ein Verweis dort gilt.
    const text = await files.readTextAt(pathOf(name), USER_TEMPLATE_BYTES, { follow: true })
    if (text !== undefined) return text
  }
  return undefined
}

/** Alle Vorlagen: die Benutzervorlagen gelesen, die Wahl und das Einsetzen entscheidet `resolveTemplates`. */
async function readTemplates(
  files: EnvironmentFiles,
  context: SetupContext,
  project: string,
  tickets: string
): Promise<Record<SetupTemplateId, ResolvedTemplate>> {
  const texts = await Promise.all(
    setupTemplateIds.map(
      async (id) => [id, await userTemplate(files, context.userTemplatePath, id, context.language)] as const
    )
  )
  const user: Partial<Record<SetupTemplateId, string>> = {}
  for (const [id, text] of texts) if (text !== undefined) user[id] = text
  return resolveTemplates(user, context.language, project, tickets, context.texts)
}

/** Das erste Feature: der Inhalt des Ticket-Ordners, wenn es ihn gibt, entscheidet `firstFeatureFiles`. */
async function featureFiles(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: EntryPath,
  folder: boolean,
  language: Language
): Promise<Array<readonly [EntryPath, SetupTemplateId]>> {
  if (!folder) return firstFeatureFiles(root, 'new', language)
  const checked = await checkRoot(files, environmentPath, root)
  if ('problem' in checked) return []
  const entries = await files.list(environmentPath, checked.root)
  return firstFeatureFiles(root, Array.isArray(entries) ? entries : undefined, language)
}

/** Was an einem Pfad im Ordner liegt. Ein Verweis nach draußen zählt als `other` und wird nie angefasst. */
async function probe(files: EnvironmentFiles, environmentPath: AbsolutePath, path: EntryPath): Promise<Probe> {
  if ((await checkReference(files, environmentPath, path)) === undefined) return { kind: 'other' }
  const read = await files.readText(environmentPath, path)
  if ('text' in read) return { kind: 'file', text: read.text }
  return read.reason === 'missing' && (await files.kind(environmentPath, path, { follow: false })) !== 'link'
    ? { kind: 'missing' }
    : { kind: 'other' }
}

/** Gibt es einen Ordner (oder sonst etwas) an dem Pfad? Ein Verweis zählt, auch einer nach draußen. */
async function exists(files: EnvironmentFiles, environmentPath: AbsolutePath, path: EntryPath): Promise<boolean> {
  return typeof (await files.kind(environmentPath, path, { follow: false })) === 'string'
}

/**
 * Der Ticket-Ordner: aus einer vorhandenen `.minimap/workflow.json` (dann fest),
 * sonst die Wahl im Dialog. Geprüft wie der Basisordner des Boards; fehlen darf er.
 */
async function ticketRoot(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  wanted: string | undefined,
  language: Language
): Promise<
  { root: EntryPath; locked: boolean; folder: boolean; config: WorkflowConfig } | { problem: SetupRootProblem }
> {
  const repo = await readRepoConfig(files, environmentPath, language)
  const locked = repo.kind === 'ok'
  const defaults = workflowDefaults(language)
  const configOf = (root: string): WorkflowConfig =>
    repo.kind === 'ok' ? repo.config : normalizeConfig({ ...defaults, root }, defaults)
  const wantedChoice = wantedRoot(repo.kind === 'ok' ? repo.config.root : undefined, wanted)
  if ('problem' in wantedChoice) return wantedChoice
  const { root } = wantedChoice
  const checked = await checkRoot(files, environmentPath, root)
  if ('root' in checked) return { root, locked, folder: true, config: configOf(root) }
  if (checked.problem !== 'missing') return { problem: checked.problem }
  if ((await checkReference(files, environmentPath, root)) === undefined) return { problem: 'outside' }
  return { root, locked, folder: false, config: configOf(root) }
}

interface FullPlan {
  root: EntryPath
  locked: boolean
  /** Die Workflow-Konfiguration: die vorhandene oder die Vorgabe mit dem gewählten Ticket-Ordner. */
  config: WorkflowConfig
  agentFile: 'AGENTS.md' | 'CLAUDE.md'
  steps: ContentStep[]
  folder: boolean
  workflow: boolean
  templates: Array<{ path: string; action: 'create' | 'skip' }>
  /** Die erste Nachricht der Einrichtungs-Session. */
  initPrompt: string
}

/**
 * Das Kennzeichen eines Vorlagentextes in `setup.json` (`setupHash`). Kein
 * Stand einer Datei, darum nicht die `version` des Datei-Ports: Es steht in der
 * Datei und muss über Versionen der App gleich bleiben.
 */
const recordHash = (files: EnvironmentFiles) => setupHash(files.hash.sha256OfText)

async function fullPlan(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  wantedRoot: string | undefined,
  context: SetupContext
): Promise<FullPlan | { problem: SetupRootProblem }> {
  const root = await ticketRoot(files, environmentPath, wantedRoot, context.language)
  if ('problem' in root) return root
  const templates = await readTemplates(files, context, basename(environmentPath), root.root)
  const extra = await featureFiles(files, environmentPath, root.root, root.folder, context.language)
  const paths = [...CONTENT_PATHS, ...extra.map(([path]) => path)]
  const probes = Object.fromEntries(
    await Promise.all(paths.map(async (path) => [path, await probe(files, environmentPath, path)] as const))
  )
  const { agentFile, steps } = planContent({ templates, files: probes, hash: recordHash(files), extra })
  return {
    root: root.root,
    locked: root.locked,
    config: root.config,
    agentFile,
    steps,
    folder: root.folder,
    workflow: await exists(files, environmentPath, REPO_CONFIG_PATH),
    templates: (await context.sessionTemplates?.plan(environmentPath, root.config)) ?? [],
    initPrompt: templates['init-session'].text
  }
}

/** Was die Einrichtung täte, ohne zu schreiben. `root`: die Wahl im Dialog; ohne sie `.scratch`. */
export async function planSetup(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: string | undefined,
  context: SetupContext
): Promise<SetupPlan> {
  const state = await setupState(files, environmentPath)
  if (state.configured) return { kind: 'configured', newer: state.newer }
  const plan = await fullPlan(files, environmentPath, root, context)
  if ('problem' in plan) return { kind: 'invalid', problem: plan.problem }
  const skill = await ticketsSkillItems(environmentPath, context, plan)
  return {
    kind: 'ready',
    root: plan.root,
    rootLocked: plan.locked,
    agentFile: plan.agentFile,
    items: [...planItems(plan), ...skill]
  }
}

/** Legt eine Datei an, die es noch nicht gibt; nur im Ordner. `false`: Es gibt sie schon. */
async function createFile(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  path: EntryPath,
  text: string
): Promise<boolean> {
  // Der Ordner darüber; `undefined` für eine Datei direkt in der Umgebung.
  const parent = relativePath(path.split('/').slice(0, -1).join('/'))
  const folder = parent ? await files.makeFolder(environmentPath, parent, { parents: true }) : 'exists'
  if (typeof folder === 'object') throw failureOf(folder.reason)
  // Anlegen ist ein Schritt (`createExclusive`): Zwei gleichzeitige Aufrufe legen nie beide an.
  const created = await files.createExclusive(environmentPath, path, text)
  if ('version' in created) return true
  if (created.reason === 'exists') return false
  throw failureOf(created.reason)
}

/** Ersetzt eine vorhandene Datei, aber nur, wenn sie noch so ist wie beim Planen. */
async function appendTo(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  path: EntryPath,
  before: string,
  text: string
): Promise<void> {
  let changed = false
  const result = await files.update(environmentPath, path, (current) => {
    changed = current !== before
    return changed ? undefined : text
  })
  if ('reason' in result) throw failureOf(result.reason)
  if (changed) throw new StepFailure('changed')
}

/** Die Gründe des Datei-Ports, die die Oberfläche selbst in Worte fasst; die übrigen sind `error`. */
const STEP_FAILURES: Partial<Record<FileReason, Exclude<SetupFailure, 'error'>>> = {
  outside: 'outside',
  changed: 'changed',
  missing: 'changed',
  exists: 'exists'
}

/** Der Fehler eines Schritts zu einem Grund des Datei-Ports. */
function failureOf(reason: FileReason): Error {
  const failure = STEP_FAILURES[reason]
  return failure ? new StepFailure(failure) : new FileFailure(reason)
}

/**
 * Richtet den Ordner ein. `root`: die Wahl im Dialog (gilt nicht, wenn es schon
 * `.minimap/workflow.json` gibt). Eine vorhandene `setup.json` bleibt, wie sie ist.
 */
export async function runSetup(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: string | undefined,
  context: SetupContext
): Promise<SetupResult> {
  const state = await setupState(files, environmentPath)
  if (state.configured) return { kind: 'configured', newer: state.newer }
  const plan = await fullPlan(files, environmentPath, root, context)
  if ('problem' in plan) return { kind: 'invalid', problem: plan.problem }
  const run: SetupRun = { files, environmentPath, created: [], current: '' }
  try {
    await writeContent(run, plan.steps)
    await createRoot(run, plan)
    // Vor `setup.json`: Scheitert der Skill, setzt ein neuer Lauf fort.
    const skill = await writeTicketsSkill(environmentPath, context, plan)
    run.created.push(...skill.created)
    if (skill.failed) return { kind: 'failed', ...skill.failed, created: run.created }
    const failed = await writeConfig(run, plan, context)
    if (failed) return failed
    await writeRecord(run, plan, context)
    // Das Ticket „Einrichtung prüfen“ gehört dazu, wenn diese oder eine frühere, abgebrochene Einrichtung es angelegt hat.
    const ticket = plan.steps.find(
      ({ template, action }) => template === 'feature-ticket' && (action === 'create' || action === 'done')
    )?.path
    return { kind: 'done', created: run.created, initPrompt: plan.initPrompt, ...(ticket ? { ticket } : {}) }
  } catch (error) {
    if (error instanceof StepFailure)
      return { kind: 'failed', path: run.current, reason: error.reason, created: run.created }
    if (error instanceof FileFailure) return failedAt(run, run.current, error.fileReason)
    return { kind: 'failed', path: run.current, reason: 'error', message: message(error), created: run.created }
  }
}

/** Ein Lauf der Einrichtung: was schon angelegt ist und an welchem Pfad er gerade ist, für die Meldung bei einem Fehler. */
interface SetupRun {
  readonly files: EnvironmentFiles
  readonly environmentPath: AbsolutePath
  readonly created: string[]
  current: string
}

const failedAt = (run: SetupRun, path: string, fileReason: FileReason): SetupResult => ({
  kind: 'failed',
  path,
  reason: 'error',
  fileReason,
  created: run.created
})

async function writeContent(run: SetupRun, steps: ContentStep[]): Promise<void> {
  for (const step of steps) {
    run.current = step.path
    if (await writeStep(run.files, run.environmentPath, step)) run.created.push(step.path)
  }
}

/** `true`: Die Datei ist angelegt oder um den Abschnitt ergänzt. */
async function writeStep(files: EnvironmentFiles, environmentPath: AbsolutePath, step: ContentStep): Promise<boolean> {
  if (step.action === 'create' && step.write !== undefined) {
    if (!(await createFile(files, environmentPath, step.path, step.write))) throw new StepFailure('exists')
    return true
  }
  if (step.action === 'section' && step.write !== undefined && step.before !== undefined) {
    await appendTo(files, environmentPath, step.path, step.before, step.write)
    return true
  }
  return false
}

async function createRoot(run: SetupRun, plan: FullPlan): Promise<void> {
  run.current = plan.root
  if (plan.folder) return
  const made = await run.files.makeFolder(run.environmentPath, plan.root, { parents: true })
  if (typeof made === 'object') throw failureOf(made.reason)
  run.created.push(plan.root)
}

/** Startvorlagen und `workflow.json`. Scheitert eines davon mit einer Meldung, das Ergebnis dafür. */
async function writeConfig(run: SetupRun, plan: FullPlan, context: SetupContext): Promise<SetupResult | undefined> {
  // Erst die Startvorlagen: Gibt es Vorlagen-Dateien, gehören die Prompts nicht mehr in `workflow.json`.
  let templateFiles = false
  if (context.sessionTemplates) {
    const seeded = await context.sessionTemplates.seed(run.environmentPath, plan.config)
    run.created.push(...seeded.created)
    if (seeded.kind === 'failed') return failedAt(run, seeded.path, seeded.fileReason)
    templateFiles = seeded.filesExist
  }
  run.current = REPO_CONFIG_PATH
  const written = await writeRepoConfig(run.files, run.environmentPath, plan.config, null, !templateFiles)
  if (written.kind === 'saved') run.created.push(REPO_CONFIG_PATH)
  else if (written.kind === 'refused') throw new StepFailure('outside')
  else if (written.kind === 'failed') return failedAt(run, REPO_CONFIG_PATH, written.reason)
  return undefined
}

async function writeRecord(run: SetupRun, plan: FullPlan, context: SetupContext): Promise<void> {
  run.current = SETUP_PATH
  const record = setupRecord(context.appVersion, context.language, plan.agentFile, plan.steps)
  // Eine eben von anderswo entstandene `setup.json` bleibt: Der Ordner ist dann eingerichtet.
  if (await createFile(run.files, run.environmentPath, SETUP_PATH, setupRecordText(record)))
    run.created.push(SETUP_PATH)
}
