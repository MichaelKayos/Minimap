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
import { createHash } from 'node:crypto'
import { basename, join } from 'node:path'
import type { Language } from '../../shared/i18n'
import {
  DEFAULT_TICKET_ROOT,
  SECTION_END,
  SECTION_START,
  SETUP_PATH,
  SETUP_VERSION,
  setupTemplateIds,
  type SetupPlan,
  type SetupPlanItem,
  type SetupFailure,
  type SetupResult,
  type SetupRootProblem,
  type SetupTemplateId
} from '../../shared/setup/model'
import type { FileReason } from '../ports/environment-files'
import { builtinTemplates, fillPlaceholders, fillSection, firstFeature, userTemplateFile } from '../../shared/setup/templates'
import { normalizeConfig } from '../../shared/workflow/config'
import { REPO_CONFIG_PATH, type WorkflowConfig } from '../../shared/workflow/model'
import { pathProblem, relativePath } from '../../shared/workflow/paths'
import { CONTENT_PATHS, contentItems, planContent, setupRecord, setupRecordText, type ContentStep, type Probe, type ResolvedTemplate } from '../../shared/setup/plan'
import { setupHash, stripBom } from '../../shared/text-shape'
import { environmentFilesPort } from '../environment-files'
import { workflowDefaults } from '../workflow/config-store'
import { readRepoConfig, writeRepoConfig } from '../workflow/repo-config'
import { checkRoot } from '../workflow/read'
import { checkReference, serially } from '../workflow/write'

/**
 * Das Anlegen der Startvorlagen für Sessions (session-templates/04). `plan`
 * sagt ohne zu schreiben, welche Vorlagen entstehen und welche schon da sind;
 * `seed` legt die fehlenden an und überschreibt nie.
 */
export interface SessionTemplateSeeder {
  plan(environmentPath: string, config: WorkflowConfig): Promise<Array<{ path: string; action: 'create' | 'skip' }>>
  /** `filesExist`: Danach gibt es Vorlagen-Dateien; dann gehören die Prompts nicht in `workflow.json`. */
  seed(environmentPath: string, config: WorkflowConfig): Promise<
    | { kind: 'done'; created: string[]; filesExist: boolean }
    | { kind: 'failed'; path: string; message: string; created: string[]; filesExist: boolean }
  >
}

export interface SetupContext {
  /** Der Ordner der Benutzervorlagen (`setup-templates/` im Benutzerdatenordner). */
  userTemplatesFolder: string
  appVersion: string
  language: Language
  /** Fehlt, solange es session-templates/04 nicht gibt: Dann entstehen keine Startvorlagen. */
  sessionTemplates?: SessionTemplateSeeder | undefined
}

/**
 * Das Kennzeichen eines Vorlagentextes in `setup.json` (`setupHash`). Kein
 * Stand einer Datei, darum nicht die `version` des Datei-Ports: Es steht in der
 * Datei und muss über Versionen der App gleich bleiben.
 */
const recordHash = setupHash((text) => createHash('sha256').update(text, 'utf8').digest('hex'))

/** Größer ist keine Vorlage, die ein Mensch pflegt. */
const USER_TEMPLATE_BYTES = 1_000_000

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Ein Schritt scheitert aus einem Grund, den die Oberfläche selbst in Worte fasst. */
class StepFailure extends Error {
  constructor(readonly reason: Exclude<SetupFailure, 'error'>) {
    super(reason)
  }
}

/** Ob der Ordner eingerichtet ist: Es gibt `.minimap/setup.json` (auch eine, die nicht taugt). */
export async function setupState(environmentPath: string): Promise<{ configured: false } | { configured: true; newer: boolean }> {
  if (!(await exists(environmentPath, SETUP_PATH))) return { configured: false }
  const read = await environmentFilesPort().readText(environmentPath, SETUP_PATH)
  let version: unknown
  try {
    version = 'reason' in read ? undefined : (JSON.parse(stripBom(read.text)) as { version?: unknown }).version
  } catch {
    version = undefined
  }
  return { configured: true, newer: typeof version === 'number' && version > SETUP_VERSION }
}

/** Eine Benutzervorlage: erst `<id>.<sprache>.md`, dann `<id>.md`. */
async function userTemplate(folder: string, id: SetupTemplateId, language: Language): Promise<string | undefined> {
  for (const name of [userTemplateFile(id, language), userTemplateFile(id)]) {
    // Im Benutzerdatenordner, nicht in der Umgebung: Ein Verweis dort gilt.
    const text = await environmentFilesPort().readTextAt(join(folder, name), USER_TEMPLATE_BYTES, { follow: true })
    if (text !== undefined) return stripBom(text)
  }
  return undefined
}

/** Alle Vorlagen mit eingesetzten Platzhaltern; eine Benutzervorlage gilt statt der eingebauten. */
async function resolveTemplates(context: SetupContext, project: string, tickets: string): Promise<Record<SetupTemplateId, ResolvedTemplate>> {
  const entries = await Promise.all(setupTemplateIds.map(async (id) => {
    const builtin = builtinTemplates[id]
    const user = await userTemplate(context.userTemplatesFolder, id, context.language)
    let text = fillPlaceholders(user ?? builtin.text[context.language], { project, tickets })
    if (!text.endsWith('\n')) text += '\n'
    // Ohne Kennzeichen fände eine spätere Einrichtung den Abschnitt nicht wieder.
    if (id === 'agents-section' && !text.includes(SECTION_START)) text = `${SECTION_START}\n${text}${SECTION_END}\n`
    return [id, { text, source: user === undefined ? 'builtin' : 'user', version: builtin.version } satisfies ResolvedTemplate] as const
  }))
  const resolved = Object.fromEntries(entries) as Record<SetupTemplateId, ResolvedTemplate>
  // Die neue Agenten-Datei enthält den Abschnitt, wie ihn `agents-section` ergibt.
  resolved.agents = { ...resolved.agents, text: fillSection(resolved.agents.text, resolved['agents-section'].text) }
  return resolved
}

/**
 * Das erste Feature: nur, wenn der Ticket-Ordner noch keines hat (keinen
 * sichtbaren Unterordner außer dem eigenen eines früheren Laufs).
 */
async function featureFiles(environmentPath: string, root: string, folder: boolean, language: Language):
  Promise<Array<readonly [string, SetupTemplateId]>> {
  const names = firstFeature[language]
  if (folder) {
    const checked = await checkRoot(environmentPath, root)
    if ('problem' in checked) return []
    const entries = await environmentFilesPort().list(environmentPath, checked.root)
    if (!Array.isArray(entries)) return []
    const others = entries.filter(({ name, kind }) => !name.startsWith('.') && name !== names.folder && (kind === 'folder' || kind === 'link'))
    if (others.length) return []
  }
  const feature = `${root}/${names.folder}`
  return [[`${feature}/spec.md`, 'feature-spec'], [`${feature}/issues/${names.ticket}`, 'feature-ticket']]
}

/** Was an einem Pfad im Ordner liegt. Ein Verweis nach draußen zählt als `other` und wird nie angefasst. */
async function probe(environmentPath: string, path: string): Promise<Probe> {
  if ((await checkReference(environmentPath, path)) === undefined) return { kind: 'other' }
  const read = await environmentFilesPort().readText(environmentPath, path)
  if ('text' in read) return { kind: 'file', text: read.text }
  return read.reason === 'missing' && (await environmentFilesPort().kind(environmentPath, path, { follow: false })) !== 'link' ? { kind: 'missing' } : { kind: 'other' }
}

/** Gibt es einen Ordner (oder sonst etwas) an dem Pfad? Ein Verweis zählt, auch einer nach draußen. */
async function exists(environmentPath: string, path: string): Promise<boolean> {
  return typeof (await environmentFilesPort().kind(environmentPath, path, { follow: false })) === 'string'
}

/**
 * Der Ticket-Ordner: aus einer vorhandenen `.minimap/workflow.json` (dann fest),
 * sonst die Wahl im Dialog. Geprüft wie der Basisordner des Boards; fehlen darf er.
 */
async function ticketRoot(environmentPath: string, wanted: string | undefined, language: Language):
  Promise<{ root: string; locked: boolean; folder: boolean; config: WorkflowConfig } | { problem: SetupRootProblem }> {
  const repo = await readRepoConfig(environmentPath, language)
  const locked = repo.kind === 'ok'
  const defaults = workflowDefaults(language)
  const configOf = (root: string): WorkflowConfig => (repo.kind === 'ok' ? repo.config : normalizeConfig({ ...defaults, root }, defaults))
  const value = locked ? repo.config.root : wanted ?? DEFAULT_TICKET_ROOT
  const root = relativePath(value)
  if (root === undefined) return { problem: value.trim() ? pathProblem(value) ?? 'invalid' : 'invalid' }
  const checked = await checkRoot(environmentPath, root)
  if ('root' in checked) return { root, locked, folder: true, config: configOf(root) }
  if (checked.problem !== 'missing') return { problem: checked.problem }
  if ((await checkReference(environmentPath, root)) === undefined) return { problem: 'outside' }
  return { root, locked, folder: false, config: configOf(root) }
}

interface FullPlan {
  root: string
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

async function fullPlan(environmentPath: string, wantedRoot: string | undefined, context: SetupContext):
  Promise<FullPlan | { problem: SetupRootProblem }> {
  const root = await ticketRoot(environmentPath, wantedRoot, context.language)
  if ('problem' in root) return root
  const templates = await resolveTemplates(context, basename(environmentPath), root.root)
  const extra = await featureFiles(environmentPath, root.root, root.folder, context.language)
  const paths = [...CONTENT_PATHS, ...extra.map(([path]) => path)]
  const files = Object.fromEntries(await Promise.all(paths.map(async (path) => [path, await probe(environmentPath, path)] as const)))
  const { agentFile, steps } = planContent({ templates, files, hash: recordHash, extra })
  return {
    root: root.root,
    locked: root.locked,
    config: root.config,
    agentFile,
    steps,
    folder: root.folder,
    workflow: await exists(environmentPath, REPO_CONFIG_PATH),
    templates: (await context.sessionTemplates?.plan(environmentPath, root.config)) ?? [],
    initPrompt: templates['init-session'].text
  }
}

function itemsOf(plan: FullPlan): SetupPlanItem[] {
  return [
    ...contentItems(plan.steps),
    { path: plan.root, kind: 'folder', action: plan.folder ? 'skip' : 'create' },
    ...plan.templates.map(({ path, action }): SetupPlanItem => ({ path, kind: 'template', action })),
    { path: REPO_CONFIG_PATH, kind: 'workflow', action: plan.workflow ? 'skip' : 'create' },
    { path: SETUP_PATH, kind: 'record', action: 'create' }
  ]
}

/** Was die Einrichtung täte, ohne zu schreiben. `root`: die Wahl im Dialog; ohne sie `.scratch`. */
export async function planSetup(environmentPath: string, root: string | undefined, context: SetupContext): Promise<SetupPlan> {
  const state = await setupState(environmentPath)
  if (state.configured) return { kind: 'configured', newer: state.newer }
  const plan = await fullPlan(environmentPath, root, context)
  if ('problem' in plan) return { kind: 'invalid', problem: plan.problem }
  return { kind: 'ready', root: plan.root, rootLocked: plan.locked, agentFile: plan.agentFile, items: itemsOf(plan) }
}

/** Legt eine Datei an, die es noch nicht gibt; nur im Ordner. `false`: Es gibt sie schon. */
async function createFile(environmentPath: string, path: string, text: string): Promise<boolean> {
  return serially(join(environmentPath, ...path.split('/')), async () => {
    const parent = path.split('/').slice(0, -1).join('/')
    const folder = parent ? await environmentFilesPort().makeFolder(environmentPath, parent, { parents: true }) : 'exists'
    if (typeof folder === 'object') throw failureOf(folder.reason)
    const created = await environmentFilesPort().createExclusive(environmentPath, path, text)
    if ('version' in created) return true
    if (created.reason === 'exists') return false
    throw failureOf(created.reason)
  })
}

/** Ersetzt eine vorhandene Datei, aber nur, wenn sie noch so ist wie beim Planen. */
async function appendTo(environmentPath: string, path: string, before: string, text: string): Promise<void> {
  let changed = false
  const result = await environmentFilesPort().update(environmentPath, path, (current) => {
    changed = current !== before
    return changed ? undefined : text
  })
  if ('reason' in result) throw failureOf(result.reason)
  if (changed) throw new StepFailure('changed')
}

/** Die Gründe des Datei-Ports, die die Oberfläche selbst in Worte fasst; die übrigen sind `error`. */
const STEP_FAILURES: Partial<Record<FileReason, Exclude<SetupFailure, 'error'>>> = { outside: 'outside', changed: 'changed', missing: 'changed', exists: 'exists' }

/** Der Fehler eines Schritts zu einem Grund des Datei-Ports. */
function failureOf(reason: FileReason): Error {
  const failure = STEP_FAILURES[reason]
  return failure ? new StepFailure(failure) : new Error(reason)
}

/**
 * Richtet den Ordner ein. `root`: die Wahl im Dialog (gilt nicht, wenn es schon
 * `.minimap/workflow.json` gibt). Eine vorhandene `setup.json` bleibt, wie sie ist.
 */
export async function runSetup(environmentPath: string, root: string | undefined, context: SetupContext): Promise<SetupResult> {
  const state = await setupState(environmentPath)
  if (state.configured) return { kind: 'configured', newer: state.newer }
  const plan = await fullPlan(environmentPath, root, context)
  if ('problem' in plan) return { kind: 'invalid', problem: plan.problem }
  const run: SetupRun = { environmentPath, created: [], current: '' }
  try {
    await writeContent(run, plan.steps)
    await createRoot(run, plan)
    const failed = await writeConfig(run, plan, context)
    if (failed) return failed
    await writeRecord(run, plan, context)
    // Das Ticket „Einrichtung prüfen“ gehört dazu, wenn diese oder eine frühere, abgebrochene Einrichtung es angelegt hat.
    const ticket = plan.steps.find(({ template, action }) => template === 'feature-ticket' && (action === 'create' || action === 'done'))?.path
    return { kind: 'done', created: run.created, initPrompt: plan.initPrompt, ...(ticket ? { ticket } : {}) }
  } catch (error) {
    return error instanceof StepFailure
      ? { kind: 'failed', path: run.current, reason: error.reason, created: run.created }
      : { kind: 'failed', path: run.current, reason: 'error', message: message(error), created: run.created }
  }
}

/** Ein Lauf der Einrichtung: was schon angelegt ist und an welchem Pfad er gerade ist, für die Meldung bei einem Fehler. */
interface SetupRun {
  readonly environmentPath: string
  readonly created: string[]
  current: string
}

const failedAt = (run: SetupRun, path: string, failure: string): SetupResult =>
  ({ kind: 'failed', path, reason: 'error', message: failure, created: run.created })

async function writeContent(run: SetupRun, steps: ContentStep[]): Promise<void> {
  for (const step of steps) {
    run.current = step.path
    if (await writeStep(run.environmentPath, step)) run.created.push(step.path)
  }
}

/** `true`: Die Datei ist angelegt oder um den Abschnitt ergänzt. */
async function writeStep(environmentPath: string, step: ContentStep): Promise<boolean> {
  if (step.action === 'create' && step.write !== undefined) {
    if (!(await createFile(environmentPath, step.path, step.write))) throw new StepFailure('exists')
    return true
  }
  if (step.action === 'section' && step.write !== undefined && step.before !== undefined) {
    await appendTo(environmentPath, step.path, step.before, step.write)
    return true
  }
  return false
}

async function createRoot(run: SetupRun, plan: FullPlan): Promise<void> {
  run.current = plan.root
  if (plan.folder) return
  const made = await environmentFilesPort().makeFolder(run.environmentPath, plan.root, { parents: true })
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
    if (seeded.kind === 'failed') return failedAt(run, seeded.path, seeded.message)
    templateFiles = seeded.filesExist
  }
  run.current = REPO_CONFIG_PATH
  const written = await writeRepoConfig(run.environmentPath, plan.config, null, !templateFiles)
  if (written.kind === 'saved') run.created.push(REPO_CONFIG_PATH)
  else if (written.kind === 'refused') throw new StepFailure('outside')
  else if (written.kind === 'failed') return failedAt(run, REPO_CONFIG_PATH, written.message)
  return undefined
}

async function writeRecord(run: SetupRun, plan: FullPlan, context: SetupContext): Promise<void> {
  run.current = SETUP_PATH
  const record = setupRecord(context.appVersion, context.language, plan.agentFile, plan.steps)
  // Eine eben von anderswo entstandene `setup.json` bleibt: Der Ordner ist dann eingerichtet.
  if (await createFile(run.environmentPath, SETUP_PATH, setupRecordText(record))) run.created.push(SETUP_PATH)
}
