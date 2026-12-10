/** Anfragen des Bereichs Workflow-Board. */
import { workflow } from '../../../shared/contract/workflow'
import { processLanguage } from '../../../shared/i18n/current'
import { normalizeConfig } from '../../../shared/workflow/config'
import type { Logger } from '../../ports/logger'
import type { AppData } from '../../ports/app-data'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppFiles } from '../../host'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { RootProblem, WorkflowConfigState } from '../../../shared/workflow/model'
import type { TemplateFileOrigin } from '../../../shared/workflow/templates'
import {
  saveWorkflowConfig,
  storedWorkflowEntry,
  workflowDefaults,
  readTicketImage,
  resolveRoot,
  writeRepoConfig,
  type Board,
  type BacklogSections,
  type BoardPreferencesStore,
  deleteTemplate,
  planBuiltinTemplates,
  readTemplateLists,
  seedBuiltinTemplates,
  type TemplateStore,
  writeTemplate,
  assignEpic,
  editFeature,
  checkReference,
  existingEntries,
  createFeature,
  setFeatureSunset,
  createTicket,
  updateTicket,
  localTemplatesFolder,
  publishConfig,
  publishLinks,
  publishTemplates,
  workflowState
} from '../../workflow'
import { forgetLink, pendingLinks, rememberLink } from '../../../shared/workflow/pending-links'
import { builtinTemplates } from '../../../shared/workflow/builtin-templates'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'
import { environmentPathIn } from './window'

/** Was die Routen des Boards brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface WorkflowParts {
  files: EnvironmentFiles
  /** Das Board: Gedächtnis des Lesens, Warteschlange und Wächter der Fenster (technik/170). */
  board: Board
  appData: AppData
  appFiles: Pick<AppFiles, 'file'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  backlog: BacklogSections
  preferences: BoardPreferencesStore
  scopeOf: ScopeOf
  log: Logger
}

const templateStore = (parts: WorkflowParts, origin: TemplateFileOrigin, environmentPath: string): TemplateStore =>
  origin === 'repo' ? { origin, environmentPath } : { origin, folder: localTemplatesFolder(parts) }

/**
 * Der Satz, der als Dateien angelegt wird: der eingebaute in der Sprache der
 * App, mit den Texten aus `prompt`, `featurePrompt` und `boardPrompt`, auch
 * wenn es schon andere Datei-Vorlagen gibt (sonst gingen eigene Prompts verloren).
 */
async function seedSet(parts: WorkflowParts, environmentPath: string): Promise<ReturnType<typeof builtinTemplates>> {
  return builtinTemplates(processLanguage(), await configOf(parts, environmentPath))
}

/**
 * Gibt es Datei-Vorlagen (Repo oder lokal)? Ab dann sind `prompt`,
 * `featurePrompt` und `boardPrompt` keine Quelle mehr und kommen nicht mehr in
 * `.minimap/workflow.json` (session-templates/04).
 */
async function hasFileTemplates(parts: WorkflowParts, environmentPath: string): Promise<boolean> {
  const lists = await readTemplateLists(parts.files, environmentPath, localTemplatesFolder(parts))
  return lists.repo.length + lists.local.length > 0
}

const configOf = async (parts: WorkflowParts, environmentPath: string): Promise<WorkflowConfigState['config']> =>
  (await workflowState(parts, environmentPath)).config

/**
 * Was am Ordner der Tickets nicht geht, wenn man ihn speichern will. Ein unbrauchbarer Pfad fällt beim
 * Prüfen auf die Vorgabe zurück; das hier meldet ihn. Ein Ordner, den es noch nicht gibt, ist erlaubt:
 * „Neues Feature“ legt ihn an. Nur nicht hinter einem Verweis nach draußen.
 */
async function rootProblem(
  files: EnvironmentFiles,
  environmentPath: string,
  root: string
): Promise<RootProblem | undefined> {
  const resolved = await resolveRoot(files, environmentPath, root)
  if (!('problem' in resolved)) return undefined
  if (resolved.problem !== 'missing') return resolved.problem
  return (await checkReference(files, environmentPath, root)) === undefined ? 'outside' : undefined
}

export function routeWorkflow(router: AppRouter, parts: WorkflowParts): Disposable {
  const { files, appData, registry, backlog, preferences } = parts
  const environmentPathOf = environmentPathIn(registry)
  return router.area(workflow, {
    show: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment)
        parts.board.watch.showWorkflow(environment.path, (await configOf(parts, environment.path)).root, sender)
    },
    config: (_input, sender) => workflowState(parts, environmentPathOf(sender)),
    preferences: () => preferences.boardPreferences(),
    setPreferences: (change) => preferences.setBoardPreferences(change),
    backlogCollapsed: () => backlog.backlogCollapsed(),
    setBacklogCollapsed: ({ environment, sections }) => backlog.setBacklogCollapsed(environment, sections),
    checkRoot: async (root, sender) => {
      const resolved = await resolveRoot(files, environmentPathOf(sender), root)
      return 'problem' in resolved ? resolved.problem : null
    },
    saveConfig: async ({ config: input, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const language = processLanguage()
      const wanted = normalizeConfig(input, workflowDefaults(language))
      const problem = await rootProblem(files, environmentPath, input.root)
      if (problem) return { kind: 'invalid' as const, problem }
      const before = await workflowState(parts, environmentPath)
      // Der Dialog hat einen anderen Stand bearbeitet: Die Datei im Repository ist entstanden, verschwunden oder geändert.
      if (before.hash !== hash) {
        publishConfig(parts, environmentPath, before)
        return { kind: 'changed' as const, state: before }
      }
      if (before.source === 'repo') {
        const written = await writeRepoConfig(
          files,
          environmentPath,
          wanted,
          before.hash ?? '',
          !(await hasFileTemplates(parts, environmentPath))
        )
        const after = await workflowState(parts, environmentPath)
        if (written.kind === 'failed') return written
        if (written.kind !== 'saved') {
          publishConfig(parts, environmentPath, after)
          return { kind: 'changed' as const, state: after }
        }
        publishConfig(parts, environmentPath, after)
        return { kind: 'saved' as const, state: after }
      }
      saveWorkflowConfig(appData, environmentPath, wanted, language)
      const after = await workflowState(parts, environmentPath)
      // Alle Fenster dieser Umgebung lesen vom neuen Ordner.
      publishConfig(parts, environmentPath, after)
      return { kind: 'saved' as const, state: after }
    },
    storeConfigInRepo: async (_input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const before = await workflowState(parts, environmentPath)
      if (before.source === 'repo') return { kind: 'exists' as const, state: before }
      const carried = before.source === 'local' ? storedWorkflowEntry(appData, environmentPath) : undefined
      const written = await writeRepoConfig(
        files,
        environmentPath,
        before.config,
        null,
        !(await hasFileTemplates(parts, environmentPath)),
        carried
      )
      const after = await workflowState(parts, environmentPath)
      if (written.kind === 'refused') return { kind: 'refused' as const }
      if (written.kind === 'failed') return written
      publishConfig(parts, environmentPath, after)
      return written.kind === 'saved'
        ? { kind: 'saved' as const, state: after }
        : { kind: 'exists' as const, state: after }
    },
    ticketImage: ({ ticket, src }, sender) => readTicketImage(files, environmentPathOf(sender), ticket, src),
    update: async ({ path, hash, change }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await updateTicket(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        path,
        hash,
        change,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    createTicket: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await createTicket(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    createFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const config = await configOf(parts, environmentPath)
      const result = await createFeature(parts.board.state, files, environmentPath, config, input, processLanguage())
      // Ein eben angelegter Basisordner braucht einen Wächter.
      parts.board.watch.showWorkflow(environmentPath, config.root, sender)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    editFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await editFeature(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    assignEpic: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await assignEpic(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    sunsetFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await setFeatureSunset(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    templates: (_input, sender) => readTemplateLists(files, environmentPathOf(sender), localTemplatesFolder(parts)),
    saveTemplate: async ({ origin, id, template, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await writeTemplate(files, templateStore(parts, origin, environmentPath), id, template, hash)
      if (result.kind === 'saved') publishTemplates(parts, origin, environmentPath)
      return result
    },
    planTemplates: async ({ origin }, sender) => {
      const environmentPath = environmentPathOf(sender)
      return planBuiltinTemplates(
        files,
        templateStore(parts, origin, environmentPath),
        await seedSet(parts, environmentPath)
      )
    },
    seedTemplates: async ({ origin }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await seedBuiltinTemplates(
        files,
        templateStore(parts, origin, environmentPath),
        await seedSet(parts, environmentPath)
      )
      if (result.some(({ action }) => action === 'create')) publishTemplates(parts, origin, environmentPath)
      return result
    },
    deleteTemplate: async ({ origin, id, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await deleteTemplate(files, templateStore(parts, origin, environmentPath), id, hash)
      if (result.kind === 'deleted') publishTemplates(parts, origin, environmentPath)
      return result
    },
    pendingLinks: (_input, sender) => pendingLinks(environmentPathOf(sender)),
    rememberLink: (link, sender) =>
      publishLinks(parts, environmentPathOf(sender), rememberLink(environmentPathOf(sender), link)),
    forgetLink: ({ sessionId }, sender) =>
      publishLinks(parts, environmentPathOf(sender), forgetLink(environmentPathOf(sender), sessionId)),
    existing: (paths, sender) => existingEntries(files, environmentPathOf(sender), paths)
  })
}
